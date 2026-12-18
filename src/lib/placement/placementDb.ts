import fs from "fs";
import os from "os";
import path from "path";
import { db } from "@/lib/db";
import {
  PlacementQuestion,
  PlacementCategoryKey,
  QuestionDifficulty,
} from "./placementTypes";
import { PLACEMENT_QUESTIONS } from "./placementData";
import { GENERAL_APTITUDE_QUESTIONS } from "./generalAptitudeData";

function withTimeout<T>(promise: Promise<T>, ms: number = 1500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("DB_TIMEOUT")), ms)
    ),
  ]);
}

/**
 * Normalizes a database question record to the client PlacementQuestion interface
 */
interface RawDbPlacementQuestion {
  id: string;
  categoryId: string;
  subtopic: string;
  title: string;
  description: string;
  difficulty: string;
  type?: string | null;
  options?: unknown;
  correctAnswer?: number | string | null;
  explanation?: string | null;
  companies?: unknown;
  formulaOrTip?: string | null;
  hints?: unknown;
  role?: string | null;
  round?: string | null;
  year?: number | null;
  sourceUrl?: string | null;
  evidenceType?: string | null;
  isApproved?: boolean | null;
  isPractice?: boolean | null;
}

function mapDbQuestionToPlacementQuestion(raw: RawDbPlacementQuestion): PlacementQuestion {
  return {
    id: raw.id,
    categoryId: raw.categoryId as PlacementCategoryKey,
    subtopic: raw.subtopic,
    title: raw.title,
    description: raw.description,
    difficulty: raw.difficulty as QuestionDifficulty,
    type: (raw.type || "MCQ") as "MCQ" | "CODE",
    options: Array.isArray(raw.options) ? raw.options : [],
    correctAnswer: Number(raw.correctAnswer ?? 0),
    explanation: raw.explanation || "",
    companies: Array.isArray(raw.companies) ? raw.companies : [],
    formulaOrTip: raw.formulaOrTip || undefined,
    hints: Array.isArray(raw.hints) && raw.hints.length > 0 ? raw.hints : undefined,
    role: raw.role || undefined,
    round: raw.round || undefined,
    year: raw.year ? Number(raw.year) : undefined,
    sourceUrl: raw.sourceUrl || undefined,
    evidenceType: raw.evidenceType || undefined,
    isApproved: raw.isApproved === true,
    isPractice: raw.isPractice !== false,
  };
}

const DATA_DIR =
  process.env.VERCEL || process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "skillforge-data")
    : path.join(process.cwd(), "scratch", "data");
const PUBLISHED_QUESTIONS_FILE = path.join(DATA_DIR, "placement_published_questions.json");

function readLocalPublishedQuestions(): Array<PlacementQuestion & { isApproved: boolean }> {
  try {
    if (fs.existsSync(PUBLISHED_QUESTIONS_FILE)) {
      const raw = fs.readFileSync(PUBLISHED_QUESTIONS_FILE, "utf-8");
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        return list
          .filter((q) => q.isApproved === true)
          .map((q) => ({ ...q, isApproved: true }));
      }
    }
  } catch {}
  return [];
}

/**
 * Retrieves all active placement questions.
 * Combines database-stored questions with static baseline questions and approved published questions.
 * If the database query fails, seamlessly falls back to static baseline + approved scraped questions.
 * Only returns active & approved questions.
 */
export async function getAllPlacementQuestions(): Promise<PlacementQuestion[]> {
  const localPublished = readLocalPublishedQuestions();

  try {
    const dbQuestions = await withTimeout(
      db.placementQuestion.findMany({
        where: { isActive: true, isApproved: true },
        orderBy: { createdAt: "asc" },
      })
    );

    const baselineApproved = PLACEMENT_QUESTIONS.map((q) => ({
      ...q,
      isApproved: q.isApproved ?? true,
    })).filter((q) => q.isApproved === true);

    if (!dbQuestions || dbQuestions.length === 0) {
      const combined = [...baselineApproved];
      const seen = new Set(combined.map((q) => q.id));
      for (const pub of localPublished) {
        if (!seen.has(pub.id)) combined.push(pub);
      }
      return combined;
    }

    const mappedDb = dbQuestions.map(mapDbQuestionToPlacementQuestion);
    const dbIds = new Set(mappedDb.map((q: PlacementQuestion) => q.id));

    // Preserve all static baseline questions that haven't been overwritten in DB
    const nonOverwrittenStatic = baselineApproved.filter(
      (staticQ) => !dbIds.has(staticQ.id)
    );

    const result = [...nonOverwrittenStatic, ...mappedDb];
    const resultIds = new Set(result.map((q) => q.id));
    for (const pub of localPublished) {
      if (!resultIds.has(pub.id)) result.push(pub);
    }

    return result;
  } catch (error) {
    // Falls back gracefully if database is unreachable or offline
    const fallback = PLACEMENT_QUESTIONS.map((q) => ({
      ...q,
      isApproved: q.isApproved ?? true,
    })).filter((q) => q.isApproved === true);

    const seenIds = new Set(fallback.map((q) => q.id));
    for (const pub of localPublished) {
      if (!seenIds.has(pub.id)) fallback.push(pub);
    }
    return fallback;
  }
}

/**
 * Retrieves a single placement question by ID (from DB or static fallback)
 */
export async function getPlacementQuestionById(
  questionId: string
): Promise<PlacementQuestion | null> {
  // Check static lists first
  const staticMatch =
    PLACEMENT_QUESTIONS.find((q) => q.id === questionId) ||
    GENERAL_APTITUDE_QUESTIONS.find((q) => q.id === questionId);

  try {
    const dbQ = await withTimeout(
      db.placementQuestion.findFirst({
        where: { id: questionId, isActive: true },
      })
    );
    if (dbQ) {
      return mapDbQuestionToPlacementQuestion(dbQ);
    }
  } catch (error) {
    // If DB fails, use staticMatch
  }

  return staticMatch || null;
}

/**
 * Retrieves the set of question IDs correctly solved by an authenticated user
 */
export async function getUserSolvedQuestionIds(userId: string): Promise<string[]> {
  if (!userId) return [];
  try {
    const records = await withTimeout(
      db.placementAttempt.findMany({
        where: {
          userId,
          isCorrect: true,
        },
        select: {
          questionId: true,
        },
        distinct: ["questionId"],
      })
    );

    return records.map((r: { questionId: string }) => r.questionId);
  } catch (error) {
    return [];
  }
}

/**
 * Records a student's question attempt into the database
 */
export async function recordStudentAttempt(params: {
  userId: string;
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
}): Promise<boolean> {
  const { userId, questionId, selectedAnswer, isCorrect } = params;
  if (!userId || !questionId) return false;

  try {
    await withTimeout(
      db.placementAttempt.create({
        data: {
          userId,
          questionId,
          selectedAnswer,
          isCorrect,
        },
      })
    );
    return true;
  } catch (error) {
    return false;
  }
}

export interface PlacementAttemptHistoryEntry {
  id: string;
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
  createdAt: string;
}

/**
 * Retrieves recent placement question attempts for an authenticated student.
 */
export async function getUserPlacementAttemptHistory(
  userId: string,
  limit: number = 30
): Promise<PlacementAttemptHistoryEntry[]> {
  if (!userId) return [];
  try {
    const records = await withTimeout(
      db.placementAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          questionId: true,
          selectedAnswer: true,
          isCorrect: true,
          createdAt: true,
        },
      })
    );

    return records.map((r) => ({
      id: r.id,
      questionId: r.questionId,
      selectedAnswer: r.selectedAnswer,
      isCorrect: r.isCorrect,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}
