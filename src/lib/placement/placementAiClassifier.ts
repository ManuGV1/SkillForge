import { generateAiText, isAnyAiConfigured } from "@/lib/ai/aiProvider";
import { COMPANY_PROFILES } from "@/lib/placement/companyProfiles";
import {
  PlacementCategoryKey,
  QuestionDifficulty,
} from "@/lib/placement/placementTypes";

export interface ClassifiableQuestionInput {
  title: string;
  description: string;
  options?: string[];
  company: string;
  companyMatch?: string;
  isUncertain?: boolean;
  categoryId: PlacementCategoryKey;
  subtopic: string;
  difficulty: QuestionDifficulty;
  round: string | null;
  preserveCompanyOverride?: boolean;
}

export interface AiClassifiedQuestionResult {
  company: string;
  companyMatch: "EXACT" | "CONFIDENT" | "UNCERTAIN";
  isUncertain: boolean;
  categoryId: PlacementCategoryKey;
  subtopic: string;
  difficulty: QuestionDifficulty;
  round: string | null;
  classifiedBy: "ai" | "heuristic";
}

const VALID_CATEGORIES = new Set<PlacementCategoryKey>([
  "quantitative-aptitude",
  "logical-reasoning",
  "verbal-ability",
  "dsa-coding",
  "technical-fundamentals",
  "hr-interview",
]);

const VALID_DIFFICULTIES = new Set<QuestionDifficulty>(["EASY", "MEDIUM", "HARD"]);

const KNOWN_COMPANIES = new Map<string, string>(
  COMPANY_PROFILES.map((p) => [p.key.toLowerCase(), p.key])
);

function normalizeKnownCompany(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const exact = KNOWN_COMPANIES.get(trimmed.toLowerCase());
  if (exact) return exact;
  for (const [lower, canonical] of KNOWN_COMPANIES.entries()) {
    if (trimmed.toLowerCase().includes(lower)) return canonical;
  }
  return null;
}

function extractJsonArray(raw: string): Array<Record<string, unknown>> | null {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(
      cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1")
    ) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is Record<string, unknown> =>
            Boolean(item && typeof item === "object" && !Array.isArray(item))
        )
      : null;
  } catch {
    return null;
  }
}

/**
 * Classifies extracted placement questions (company, category/topic, subtopic,
 * difficulty, and interview round) using SkillForge's shared AI provider
 * (Cloudflare Workers AI primary, Gemini fallback), safely falling back to
 * existing heuristic classifications if AI is unavailable or fails.
 */
export async function classifyPlacementQuestionsWithAi(
  items: ClassifiableQuestionInput[],
  options?: { contextCompany?: string }
): Promise<AiClassifiedQuestionResult[]> {
  const fallback: AiClassifiedQuestionResult[] = items.map((item) => ({
    company: item.company,
    companyMatch:
      item.companyMatch === "EXACT" ||
      item.companyMatch === "CONFIDENT" ||
      item.companyMatch === "UNCERTAIN"
        ? item.companyMatch
        : item.isUncertain
          ? "UNCERTAIN"
          : "CONFIDENT",
    isUncertain: Boolean(item.isUncertain),
    categoryId: item.categoryId,
    subtopic: item.subtopic,
    difficulty: item.difficulty,
    round: item.round,
    classifiedBy: "heuristic",
  }));

  if (items.length === 0 || !isAnyAiConfigured()) {
    return fallback;
  }

  const results = [...fallback];
  const BATCH_SIZE = 8;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const payload = batch.map((q, idx) => ({
      index: idx,
      title: q.title.slice(0, 120),
      description: q.description.slice(0, 450),
      hasOptions: Boolean(q.options && q.options.length >= 2),
      currentCompany: q.company,
      preserveCompanyOverride: Boolean(q.preserveCompanyOverride),
    }));

    const systemInstruction = [
      "You are SkillForge's placement question classifier.",
      "Classify each extracted placement question accurately into:",
      '- categoryId: MUST be one of ["quantitative-aptitude","logical-reasoning","verbal-ability","dsa-coding","technical-fundamentals","hr-interview"]',
      "- subtopic: concise kebab-case topic slug (e.g. 'percentages-profit-loss', 'syllogisms', 'sql-joins', 'arrays-hashing', 'star-behavioral')",
      '- difficulty: MUST be one of ["EASY","MEDIUM","HARD"]',
      "- round: concise recruitment round name (e.g. 'Online Cognitive Test', 'Coding Round', 'Technical Interview', 'HR Interview')",
      "- company: only suggest a known company if explicitly evidenced in the text (or keep currentCompany); if preserveCompanyOverride is true, keep currentCompany unchanged.",
      options?.contextCompany ? `Document/Source Company Context: ${options.contextCompany}` : "",
      'Return ONLY a valid JSON array of objects: [{"index":0,"categoryId":"...","subtopic":"...","difficulty":"MEDIUM","round":"...","company":"..."}]',
    ]
      .filter(Boolean)
      .join("\n");

    const aiRes = await generateAiText({
      systemInstruction,
      messages: [{ role: "user", text: JSON.stringify(payload) }],
      temperature: 0.1,
      maxOutputTokens: 900,
      timeoutMs: 20_000,
    });

    if (!aiRes.ok) {
      continue;
    }

    const parsed = extractJsonArray(aiRes.text);
    if (!parsed) {
      continue;
    }

    for (const entry of parsed) {
      const idx = typeof entry.index === "number" ? entry.index : -1;
      if (idx < 0 || idx >= batch.length) continue;

      const original = batch[idx];
      const base = results[i + idx];

      const nextCat =
        typeof entry.categoryId === "string" &&
        VALID_CATEGORIES.has(entry.categoryId as PlacementCategoryKey)
          ? (entry.categoryId as PlacementCategoryKey)
          : base.categoryId;

      const nextDiff =
        typeof entry.difficulty === "string" &&
        VALID_DIFFICULTIES.has(entry.difficulty.toUpperCase() as QuestionDifficulty)
          ? (entry.difficulty.toUpperCase() as QuestionDifficulty)
          : base.difficulty;

      const nextSubtopic =
        typeof entry.subtopic === "string" && entry.subtopic.trim().length >= 2
          ? entry.subtopic.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 60)
          : base.subtopic;

      const nextRound =
        typeof entry.round === "string" && entry.round.trim().length >= 3
          ? entry.round.trim().slice(0, 80)
          : base.round;

      let nextCompany = base.company;
      let nextMatch = base.companyMatch;
      let nextUncertain = base.isUncertain;

      if (!original.preserveCompanyOverride && original.isUncertain) {
        const known = normalizeKnownCompany(entry.company);
        if (known) {
          nextCompany = known;
          nextMatch = "CONFIDENT";
          nextUncertain = false;
        }
      }

      results[i + idx] = {
        company: nextCompany,
        companyMatch: nextMatch,
        isUncertain: nextUncertain,
        categoryId: nextCat,
        subtopic: nextSubtopic,
        difficulty: nextDiff,
        round: nextRound,
        classifiedBy: "ai",
      };
    }
  }

  return results;
}
