export type CloudflareRole = "user" | "model" | "system";

export interface CloudflareMessage {
  role: "user" | "model";
  text: string;
}

export interface GenerateCloudflareTextInput {
  systemInstruction?: string;
  messages: CloudflareMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export type CloudflareTextResult =
  | { ok: true; text: string; model: string; provider: "cloudflare" }
  | { ok: false; reason: string; status?: number; detail?: string };

export type CloudflareEmbedResult =
  | { ok: true; values: number[]; model: string; provider: "cloudflare" }
  | { ok: false; reason: string; status?: number; detail?: string };

export type CloudflareBatchEmbedResult =
  | { ok: true; embeddings: number[][]; model: string; provider: "cloudflare" }
  | { ok: false; reason: string; status?: number; detail?: string };

const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4/accounts";
const DEFAULT_LLM_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const DEFAULT_EMBEDDING_MODEL = "@cf/baai/bge-base-en-v1.5";
const EMBEDDING_DIMENSION = 768;

function getCloudflareCredentials(): { accountId: string; apiToken: string } | null {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) return null;
  return { accountId, apiToken };
}

export function isCloudflareConfigured(): boolean {
  return getCloudflareCredentials() !== null;
}

export function getCloudflareLlmModel(): string {
  return process.env.CLOUDFLARE_LLM_MODEL?.trim() || DEFAULT_LLM_MODEL;
}

export function getCloudflareEmbeddingModel(): string {
  return process.env.CLOUDFLARE_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
}

export function getCloudflareConfigSummary() {
  return {
    configured: isCloudflareConfigured(),
    llmModel: getCloudflareLlmModel(),
    embeddingModel: getCloudflareEmbeddingModel(),
    embeddingDimension: EMBEDDING_DIMENSION,
  };
}

function redactSecrets(text: string, secrets: string[]): string {
  let out = text;
  for (const s of secrets) {
    if (s) {
      out = out.split(s).join("[REDACTED]");
    }
  }
  return out.slice(0, 300);
}

function isValid768Vector(vec: unknown): vec is number[] {
  return (
    Array.isArray(vec) &&
    vec.length === EMBEDDING_DIMENSION &&
    vec.every((v) => typeof v === "number" && Number.isFinite(v))
  );
}

async function parseCloudflareError(
  response: Response,
  secrets: string[],
  prefix: string
): Promise<{ reason: string; detail?: string }> {
  const status = response.status;
  const rawBody = (await response.json().catch(() => null)) as {
    errors?: Array<{ code?: number; message?: string }>;
  } | null;

  const firstMsg = rawBody?.errors?.[0]?.message;
  const detail = firstMsg ? redactSecrets(firstMsg, secrets) : undefined;

  if (status === 401 || status === 403) {
    return { reason: `${prefix}_PERMISSION_DENIED`, detail };
  }
  if (status === 429) {
    return { reason: `${prefix}_RATE_LIMITED`, detail };
  }
  if (status === 404) {
    return { reason: `${prefix}_MODEL_NOT_FOUND`, detail };
  }

  return { reason: `${prefix}_HTTP_${status}`, detail };
}

/**
 * Generate text using Cloudflare Workers AI (@cf/meta/llama-3.1-8b-instruct).
 */
export async function generateCloudflareText(
  input: GenerateCloudflareTextInput
): Promise<CloudflareTextResult> {
  const creds = getCloudflareCredentials();
  if (!creds) {
    return { ok: false, reason: "CLOUDFLARE_NOT_CONFIGURED" };
  }

  const model = getCloudflareLlmModel();
  const endpoint = `${CLOUDFLARE_API_BASE}/${encodeURIComponent(creds.accountId)}/ai/run/${model}`;
  const timeoutMs = input.timeoutMs ?? 25_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [];

    if (input.systemInstruction && input.systemInstruction.trim().length > 0) {
      messages.push({ role: "system", content: input.systemInstruction.trim() });
    }

    for (const m of input.messages) {
      messages.push({
        role: m.role === "model" ? "assistant" : "user",
        content: m.text,
      });
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages,
        temperature: input.temperature ?? 0.3,
        max_tokens: input.maxOutputTokens ?? 1024,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const parsed = await parseCloudflareError(
        response,
        [creds.accountId, creds.apiToken],
        "CLOUDFLARE"
      );
      return {
        ok: false,
        reason: parsed.reason,
        status: response.status,
        detail: parsed.detail,
      };
    }

    const data = (await response.json()) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: { response?: unknown };
    };

    const rawResponse = data.result?.response;
    const text =
      typeof rawResponse === "string"
        ? rawResponse.trim()
        : rawResponse && typeof rawResponse === "object"
          ? JSON.stringify(rawResponse)
          : "";
    if (!data.success || !text) {
      const detail = data.errors?.[0]?.message
        ? redactSecrets(data.errors[0].message, [creds.accountId, creds.apiToken])
        : undefined;
      return {
        ok: false,
        reason: "CLOUDFLARE_EMPTY_RESPONSE",
        detail,
      };
    }

    return { ok: true, text, model, provider: "cloudflare" };
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof Error && error.name === "AbortError"
          ? "CLOUDFLARE_TIMEOUT"
          : "CLOUDFLARE_NETWORK_ERROR",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generate a 768-dimensional embedding vector for a single text using @cf/baai/bge-base-en-v1.5.
 */
export async function embedCloudflareText(text: string): Promise<CloudflareEmbedResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, reason: "EMPTY_TEXT" };
  }

  const batch = await embedCloudflareBatch([trimmed]);
  if (!batch.ok) {
    return {
      ok: false,
      reason: batch.reason,
      status: batch.status,
      detail: batch.detail,
    };
  }

  return {
    ok: true,
    values: batch.embeddings[0],
    model: batch.model,
    provider: "cloudflare",
  };
}

/**
 * Generate 768-dimensional embedding vectors for a batch of texts using @cf/baai/bge-base-en-v1.5.
 */
export async function embedCloudflareBatch(texts: string[]): Promise<CloudflareBatchEmbedResult> {
  const creds = getCloudflareCredentials();
  if (!creds) {
    return { ok: false, reason: "CLOUDFLARE_NOT_CONFIGURED" };
  }

  const cleaned = texts.map((t) => t.trim().slice(0, 8000)).filter((t) => t.length > 0);
  if (cleaned.length === 0) {
    return { ok: false, reason: "EMPTY_BATCH" };
  }

  const model = getCloudflareEmbeddingModel();
  const endpoint = `${CLOUDFLARE_API_BASE}/${encodeURIComponent(creds.accountId)}/ai/run/${model}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: cleaned }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const parsed = await parseCloudflareError(
        response,
        [creds.accountId, creds.apiToken],
        "CLOUDFLARE_EMBED"
      );
      return {
        ok: false,
        reason: parsed.reason,
        status: response.status,
        detail: parsed.detail,
      };
    }

    const data = (await response.json()) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: { data?: unknown[] };
    };

    const rawVectors = data.result?.data;
    if (
      !data.success ||
      !Array.isArray(rawVectors) ||
      rawVectors.length !== cleaned.length ||
      !rawVectors.every(isValid768Vector)
    ) {
      return {
        ok: false,
        reason: "CLOUDFLARE_EMBED_INVALID_DIMENSION",
      };
    }

    return {
      ok: true,
      embeddings: rawVectors,
      model,
      provider: "cloudflare",
    };
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof Error && error.name === "AbortError"
          ? "CLOUDFLARE_EMBED_TIMEOUT"
          : "CLOUDFLARE_EMBED_NETWORK_ERROR",
    };
  } finally {
    clearTimeout(timer);
  }
}
