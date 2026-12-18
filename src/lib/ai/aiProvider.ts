import {
  embedCloudflareBatch,
  embedCloudflareText,
  generateCloudflareText,
  getCloudflareConfigSummary,
  getCloudflareEmbeddingModel,
  isCloudflareConfigured,
} from "./cloudflareClient";
import {
  embedGeminiBatch,
  embedGeminiText,
  generateGeminiText,
  getCandidateEmbeddingModels,
  getGeminiConfigSummary,
  isGeminiConfigured,
  type EmbeddingTaskType,
  type GeminiMessage,
} from "./geminiClient";

export type AiProviderName = "cloudflare" | "gemini";

export interface GenerateAiTextInput {
  systemInstruction?: string;
  messages: GeminiMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export type AiTextResult =
  | { ok: true; text: string; model: string; provider: AiProviderName }
  | { ok: false; reason: string; status?: number; detail?: string };

export type AiEmbedResult =
  | { ok: true; values: number[]; model: string; provider: AiProviderName }
  | { ok: false; reason: string; status?: number; detail?: string };

export type AiBatchEmbedResult =
  | { ok: true; embeddings: number[][]; model: string; provider: AiProviderName }
  | { ok: false; reason: string; status?: number; detail?: string };

export function isAnyAiConfigured(): boolean {
  return isCloudflareConfigured() || isGeminiConfigured();
}

export function getActiveEmbeddingTarget(): {
  provider: AiProviderName;
  model: string;
} | null {
  if (isCloudflareConfigured()) {
    return { provider: "cloudflare", model: getCloudflareEmbeddingModel() };
  }
  if (isGeminiConfigured()) {
    return {
      provider: "gemini",
      model: getCandidateEmbeddingModels()[0] ?? "gemini-embedding-001",
    };
  }
  return null;
}

export function getAiProviderConfigSummary() {
  const activeEmbedding = getActiveEmbeddingTarget();
  return {
    configured: isAnyAiConfigured(),
    primaryProvider: isCloudflareConfigured()
      ? "cloudflare"
      : isGeminiConfigured()
        ? "gemini"
        : "none",
    activeEmbeddingModel: activeEmbedding?.model ?? null,
    cloudflare: getCloudflareConfigSummary(),
    gemini: getGeminiConfigSummary(),
  };
}

/**
 * Generate text using Cloudflare Workers AI (primary) with optional Gemini fallback.
 */
export async function generateAiText(input: GenerateAiTextInput): Promise<AiTextResult> {
  let cfFailure: AiTextResult | null = null;

  if (isCloudflareConfigured()) {
    const cfRes = await generateCloudflareText(input);
    if (cfRes.ok) {
      return cfRes;
    }
    cfFailure = cfRes;
  }

  if (isGeminiConfigured()) {
    const gemRes = await generateGeminiText(input);
    if (gemRes.ok) {
      return { ...gemRes, provider: "gemini" };
    }
    return cfFailure ?? gemRes;
  }

  return (
    cfFailure ?? {
      ok: false,
      reason: "NO_AI_PROVIDER_CONFIGURED",
    }
  );
}

/**
 * Generate a 768-dimensional embedding vector using Cloudflare (primary) with optional Gemini fallback.
 */
export async function embedAiText(
  text: string,
  taskType: EmbeddingTaskType = "RETRIEVAL_QUERY"
): Promise<AiEmbedResult> {
  let cfFailure: AiEmbedResult | null = null;

  if (isCloudflareConfigured()) {
    const cfRes = await embedCloudflareText(text);
    if (cfRes.ok) {
      return cfRes;
    }
    cfFailure = cfRes;
  }

  if (isGeminiConfigured()) {
    const gemRes = await embedGeminiText(text, taskType);
    if (gemRes.ok) {
      return { ...gemRes, provider: "gemini" };
    }
    return cfFailure ?? gemRes;
  }

  return (
    cfFailure ?? {
      ok: false,
      reason: "NO_AI_PROVIDER_CONFIGURED",
    }
  );
}

/**
 * Generate 768-dimensional batch embeddings using Cloudflare (primary) with optional Gemini fallback.
 */
export async function embedAiBatch(
  texts: string[],
  taskType: EmbeddingTaskType = "RETRIEVAL_DOCUMENT"
): Promise<AiBatchEmbedResult> {
  let cfFailure: AiBatchEmbedResult | null = null;

  if (isCloudflareConfigured()) {
    const cfRes = await embedCloudflareBatch(texts);
    if (cfRes.ok) {
      return cfRes;
    }
    cfFailure = cfRes;
  }

  if (isGeminiConfigured()) {
    const gemRes = await embedGeminiBatch(texts, taskType);
    if (gemRes.ok) {
      return { ...gemRes, provider: "gemini" };
    }
    return cfFailure ?? gemRes;
  }

  return (
    cfFailure ?? {
      ok: false,
      reason: "NO_AI_PROVIDER_CONFIGURED",
    }
  );
}
