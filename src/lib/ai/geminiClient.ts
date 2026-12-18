export type GeminiRole = "user" | "model";

export interface GeminiMessage {
  role: GeminiRole;
  text: string;
}

export interface GenerateGeminiTextInput {
  systemInstruction?: string;
  messages: GeminiMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export type GeminiTextResult =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: string; status?: number; detail?: string };

export type GeminiEmbedResult =
  | { ok: true; values: number[]; model: string }
  | { ok: false; reason: string; status?: number; detail?: string };

export type GeminiBatchEmbedResult =
  | { ok: true; embeddings: number[][]; model: string }
  | { ok: false; reason: string; status?: number; detail?: string };

export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const EMBEDDING_DIMENSION = 768;

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function isGeminiConfigured(): boolean {
  return getApiKey() !== null;
}

export function getCandidateLlmModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  return Array.from(
    new Set(
      [configured, "gemini-2.5-flash", "gemini-2.5-flash-lite"].filter(
        (m): m is string => Boolean(m)
      )
    )
  );
}

export function getCandidateEmbeddingModels(): string[] {
  const configured = process.env.GEMINI_EMBEDDING_MODEL?.trim();
  return Array.from(
    new Set([configured, "gemini-embedding-001"].filter((m): m is string => Boolean(m)))
  );
}

export function getGeminiConfigSummary() {
  return {
    configured: isGeminiConfigured(),
    llmModels: getCandidateLlmModels(),
    embeddingModels: getCandidateEmbeddingModels(),
    embeddingDimension: EMBEDDING_DIMENSION,
  };
}

async function parseGeminiError(
  response: Response,
  apiKey: string,
  prefix: string
): Promise<{ reason: string; detail?: string; shouldRetryNextModel: boolean }> {
  const status = response.status;
  const rawBody = (await response.json().catch(() => null)) as {
    error?: { status?: string; message?: string };
  } | null;

  const rawMsg = rawBody?.error?.message;
  const detail = rawMsg ? rawMsg.split(apiKey).join("[REDACTED]").slice(0, 300) : undefined;

  if (status === 401 || status === 403) {
    return {
      reason: `${prefix}_PERMISSION_DENIED`,
      detail,
      shouldRetryNextModel: false,
    };
  }
  if (status === 429) {
    return {
      reason: `${prefix}_RATE_LIMITED`,
      detail,
      shouldRetryNextModel: true,
    };
  }
  if (status === 404) {
    return {
      reason: `${prefix}_MODEL_NOT_FOUND`,
      detail,
      shouldRetryNextModel: true,
    };
  }

  return {
    reason: `${prefix}_HTTP_${status}`,
    detail,
    shouldRetryNextModel: status >= 500,
  };
}

/**
 * Generate text using Gemini REST API with automatic fallback across supported models.
 */
export async function generateGeminiText(input: GenerateGeminiTextInput): Promise<GeminiTextResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, reason: "GEMINI_API_KEY_NOT_CONFIGURED" };
  }

  const models = getCandidateLlmModels();
  const timeoutMs = input.timeoutMs ?? 25_000;
  let lastReason = "GEMINI_REQUEST_FAILED";
  let lastStatus: number | undefined;
  let lastDetail: string | undefined;

  for (const model of models) {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const payload: Record<string, unknown> = {
        contents: input.messages.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        generationConfig: {
          temperature: input.temperature ?? 0.3,
          maxOutputTokens: input.maxOutputTokens ?? 1024,
        },
      };

      if (input.systemInstruction && input.systemInstruction.trim().length > 0) {
        payload.systemInstruction = {
          parts: [{ text: input.systemInstruction.trim() }],
        };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        lastStatus = response.status;
        const parsed = await parseGeminiError(response, apiKey, "GEMINI");
        lastReason = parsed.reason;
        lastDetail = parsed.detail;
        if (!parsed.shouldRetryNextModel) {
          break;
        }
        continue;
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("")
          .trim() ?? "";

      if (!text) {
        lastReason = "GEMINI_EMPTY_RESPONSE";
        continue;
      }

      return { ok: true, text, model };
    } catch (error) {
      lastReason =
        error instanceof Error && error.name === "AbortError"
          ? "GEMINI_TIMEOUT"
          : "GEMINI_NETWORK_ERROR";
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: lastReason, status: lastStatus, detail: lastDetail };
}

/**
 * Generate a 768-dimensional embedding vector for a single text string.
 */
export async function embedGeminiText(
  text: string,
  taskType: EmbeddingTaskType = "RETRIEVAL_DOCUMENT"
): Promise<GeminiEmbedResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, reason: "GEMINI_API_KEY_NOT_CONFIGURED" };
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, reason: "EMPTY_TEXT" };
  }

  const models = getCandidateEmbeddingModels();
  let lastReason = "GEMINI_EMBED_FAILED";
  let lastStatus: number | undefined;
  let lastDetail: string | undefined;

  for (const model of models) {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:embedContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: trimmed.slice(0, 8000) }] },
          taskType,
          outputDimensionality: EMBEDDING_DIMENSION,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        lastStatus = response.status;
        const parsed = await parseGeminiError(response, apiKey, "GEMINI_EMBED");
        lastReason = parsed.reason;
        lastDetail = parsed.detail;
        if (!parsed.shouldRetryNextModel) {
          break;
        }
        continue;
      }

      const data = (await response.json()) as {
        embedding?: { values?: number[] };
      };

      const values = data.embedding?.values;
      if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSION) {
        lastReason = "GEMINI_EMBED_INVALID_DIMENSION";
        continue;
      }

      return { ok: true, values, model };
    } catch (error) {
      lastReason =
        error instanceof Error && error.name === "AbortError"
          ? "GEMINI_EMBED_TIMEOUT"
          : "GEMINI_EMBED_NETWORK_ERROR";
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: lastReason, status: lastStatus, detail: lastDetail };
}

/**
 * Generate 768-dimensional embedding vectors for a batch of texts using batchEmbedContents.
 */
export async function embedGeminiBatch(
  texts: string[],
  taskType: EmbeddingTaskType = "RETRIEVAL_DOCUMENT"
): Promise<GeminiBatchEmbedResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, reason: "GEMINI_API_KEY_NOT_CONFIGURED" };
  }

  const cleaned = texts.map((t) => t.trim().slice(0, 8000)).filter((t) => t.length > 0);
  if (cleaned.length === 0) {
    return { ok: false, reason: "EMPTY_BATCH" };
  }

  const models = getCandidateEmbeddingModels();
  let lastReason = "GEMINI_BATCH_EMBED_FAILED";
  let lastStatus: number | undefined;
  let lastDetail: string | undefined;

  for (const model of models) {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:batchEmbedContents`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          requests: cleaned.map((text) => ({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            taskType,
            outputDimensionality: EMBEDDING_DIMENSION,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        lastStatus = response.status;
        const parsed = await parseGeminiError(response, apiKey, "GEMINI_BATCH_EMBED");
        lastReason = parsed.reason;
        lastDetail = parsed.detail;
        if (!parsed.shouldRetryNextModel) {
          break;
        }
        continue;
      }

      const data = (await response.json()) as {
        embeddings?: Array<{ values?: number[] }>;
      };

      const embeddings = data.embeddings?.map((e) => e.values ?? []) ?? [];
      if (
        embeddings.length !== cleaned.length ||
        embeddings.some((vec) => vec.length !== EMBEDDING_DIMENSION)
      ) {
        lastReason = "GEMINI_BATCH_EMBED_INVALID_DIMENSION";
        continue;
      }

      return { ok: true, embeddings, model };
    } catch (error) {
      lastReason =
        error instanceof Error && error.name === "AbortError"
          ? "GEMINI_BATCH_EMBED_TIMEOUT"
          : "GEMINI_BATCH_EMBED_NETWORK_ERROR";
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: lastReason, status: lastStatus, detail: lastDetail };
}
