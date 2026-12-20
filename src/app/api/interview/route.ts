import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { syncStudentReadinessScore } from "@/lib/analytics/studentAnalytics";
import {
  buildIrisIntroduction,
  buildUploadedResumeSnapshot,
  evaluateInterviewSession,
  generateNextInterviewTurn,
  generateOpeningQuestion,
  getMaxQuestionsForDuration,
  loadPrivateResumeSnapshot,
  type InterviewConfig,
  type InterviewEvaluationReport,
  type InterviewLevel,
  type InterviewMode,
  type InterviewTurnMessage,
  type PrivateResumeSnapshot,
} from "@/lib/ai/interviewEngine";

export const runtime = "nodejs";
export const maxDuration = 60;

const VALID_MODES = new Set<InterviewMode>([
  "resume",
  "company",
  "technical",
  "hr",
  "mixed",
]);

const VALID_LEVELS = new Set<InterviewLevel>([
  "Beginner",
  "Intermediate",
  "Advanced",
]);

function parseMessages(raw: string): InterviewTurnMessage[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as InterviewTurnMessage[]) : [];
  } catch {
    return [];
  }
}

function parseResumeSnapshot(raw: string | null): PrivateResumeSnapshot | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PrivateResumeSnapshot;
  } catch {
    return null;
  }
}

function parseEvaluation(raw: string | null): InterviewEvaluationReport | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as InterviewEvaluationReport;
  } catch {
    return null;
  }
}

function serializeSession(row: {
  id: string;
  interviewType: string;
  company: string | null;
  jobRole: string;
  difficulty: string;
  durationMinutes: number;
  status: string;
  resumeSnapshotJson: string | null;
  messagesJson: string;
  evaluationJson: string | null;
  questionCount: number;
  maxQuestions: number;
  startedAt: Date;
  endedAt: Date | null;
  updatedAt: Date;
}) {
  const resumeSnapshot = parseResumeSnapshot(row.resumeSnapshotJson);
  return {
    id: row.id,
    interviewType: row.interviewType,
    company: row.company,
    jobRole: row.jobRole,
    difficulty: row.difficulty,
    durationMinutes: row.durationMinutes,
    status: row.status,
    resumeTitle: resumeSnapshot?.title ?? null,
    resumeSource: resumeSnapshot?.source ?? "none",
    candidateName: resumeSnapshot?.candidateName ?? null,
    messages: parseMessages(row.messagesJson),
    evaluation: parseEvaluation(row.evaluationJson),
    questionCount: row.questionCount,
    maxQuestions: row.maxQuestions,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    updatedAt: row.updatedAt,
  };
}

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const sessionId = url.searchParams.get("sessionId")?.trim();

    if (sessionId) {
      const row = await db.interviewSession.findFirst({
        where: { id: sessionId, userId: session.user.id },
      });
      if (!row) {
        return NextResponse.json(
          { success: false, error: "Interview session not found." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        session: serializeSession(row),
      });
    }

    const rows = await db.interviewSession.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      take: 10,
    });

    return NextResponse.json({
      success: true,
      sessions: rows.map(serializeSession),
    });
  } catch (error) {
    console.error("[api/interview GET]", error);
    return NextResponse.json(
      { success: false, error: "Failed to load interview sessions." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const action = typeof body.action === "string" ? body.action.toLowerCase() : "";

    if (action === "start") {
      const rawMode =
        typeof body.interviewType === "string"
          ? (body.interviewType.toLowerCase() as InterviewMode)
          : "mixed";
      const interviewType: InterviewMode = VALID_MODES.has(rawMode) ? rawMode : "mixed";

      const rawDifficulty =
        typeof body.difficulty === "string"
          ? (body.difficulty as InterviewLevel)
          : "Intermediate";
      const difficulty: InterviewLevel = VALID_LEVELS.has(rawDifficulty)
        ? rawDifficulty
        : "Intermediate";

      const rawDuration = typeof body.durationMinutes === "number" ? body.durationMinutes : 30;
      const durationMinutes = [15, 30, 45].includes(rawDuration) ? rawDuration : 30;
      const maxQuestions = getMaxQuestionsForDuration(durationMinutes);

      const jobRole =
        typeof body.jobRole === "string" && body.jobRole.trim().length > 0
          ? body.jobRole.trim().slice(0, 120)
          : "Software Engineer / SDE";

      const company =
        typeof body.company === "string" &&
        body.company.trim().length > 0 &&
        body.company.trim().toUpperCase() !== "GENERAL"
          ? body.company.trim().slice(0, 100)
          : null;

      // Private resume handling — never added to shared RAG
      const resumeSource =
        typeof body.resumeSource === "string" ? body.resumeSource.toLowerCase() : "none";
      let resumeSnapshot: PrivateResumeSnapshot | null = null;
      if (resumeSource === "saved") {
        resumeSnapshot = await loadPrivateResumeSnapshot(session.user.id);
      } else if (resumeSource === "upload") {
        const fileName =
          typeof body.resumeFileName === "string" ? body.resumeFileName : "Uploaded Resume";
        const resumeText = typeof body.resumeText === "string" ? body.resumeText : "";
        resumeSnapshot = buildUploadedResumeSnapshot(fileName, resumeText);
      }

      const config: InterviewConfig = {
        interviewType,
        company,
        jobRole,
        difficulty,
        durationMinutes,
        maxQuestions,
      };

      const introText = buildIrisIntroduction(config, resumeSnapshot);
      const introMessage: InterviewTurnMessage = {
        id: crypto.randomUUID(),
        role: "interviewer",
        content: introText,
        createdAt: new Date().toISOString(),
        isIntroduction: true,
      };

      const opening = await generateOpeningQuestion(config, resumeSnapshot);
      const firstMessage: InterviewTurnMessage = {
        id: crypto.randomUUID(),
        role: "interviewer",
        content: opening.content,
        createdAt: new Date().toISOString(),
        questionNumber: 1,
        ragSources: opening.ragSources,
      };

      const created = await db.interviewSession.create({
        data: {
          userId: session.user.id,
          interviewType,
          company,
          jobRole,
          difficulty,
          durationMinutes,
          status: "ACTIVE",
          resumeSnapshotJson: resumeSnapshot ? JSON.stringify(resumeSnapshot) : null,
          messagesJson: JSON.stringify([introMessage, firstMessage]),
          questionCount: 1,
          maxQuestions,
        },
      });

      return NextResponse.json({
        success: true,
        session: serializeSession(created),
        provider: opening.provider ?? null,
        model: opening.model ?? null,
        evidenceAvailable: opening.evidenceAvailable,
      });
    }

    if (action === "answer") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
      const answerText = typeof body.answer === "string" ? body.answer.trim() : "";

      if (!sessionId || !answerText) {
        return NextResponse.json(
          { success: false, error: "sessionId and answer are required." },
          { status: 400 }
        );
      }
      if (answerText.length > 4000) {
        return NextResponse.json(
          { success: false, error: "Answer exceeds maximum length of 4000 characters." },
          { status: 400 }
        );
      }

      const row = await db.interviewSession.findFirst({
        where: { id: sessionId, userId: session.user.id },
      });

      if (!row) {
        return NextResponse.json(
          { success: false, error: "Interview session not found." },
          { status: 404 }
        );
      }
      if (row.status === "COMPLETED") {
        return NextResponse.json(
          { success: false, error: "This interview session is already completed." },
          { status: 409 }
        );
      }

      const history = parseMessages(row.messagesJson);
      const candidateMessage: InterviewTurnMessage = {
        id: crypto.randomUUID(),
        role: "candidate",
        content: answerText,
        createdAt: new Date().toISOString(),
      };
      const updatedHistory = [...history, candidateMessage];

      const config: InterviewConfig = {
        interviewType: (VALID_MODES.has(row.interviewType as InterviewMode)
          ? row.interviewType
          : "mixed") as InterviewMode,
        company: row.company,
        jobRole: row.jobRole,
        difficulty: (VALID_LEVELS.has(row.difficulty as InterviewLevel)
          ? row.difficulty
          : "Intermediate") as InterviewLevel,
        durationMinutes: row.durationMinutes,
        maxQuestions: row.maxQuestions,
      };
      const resumeSnapshot = parseResumeSnapshot(row.resumeSnapshotJson);

      const nextTurn = await generateNextInterviewTurn(
        config,
        resumeSnapshot,
        updatedHistory,
        answerText
      );

      const nextQuestionNumber = nextTurn.shouldEnd ? row.questionCount : row.questionCount + 1;
      const interviewerMessage: InterviewTurnMessage = {
        id: crypto.randomUUID(),
        role: "interviewer",
        content: nextTurn.content,
        createdAt: new Date().toISOString(),
        questionNumber: nextTurn.shouldEnd ? undefined : nextQuestionNumber,
        ragSources: nextTurn.ragSources,
      };

      const finalMessages = [...updatedHistory, interviewerMessage];

      let evaluationJson: string | null = row.evaluationJson;
      if (nextTurn.shouldEnd) {
        try {
          const evalRes = await evaluateInterviewSession(config, finalMessages);
          if (evalRes.ok) {
            evaluationJson = JSON.stringify(evalRes.report);
          }
        } catch (evalErr) {
          console.warn("[api/interview] Auto-evaluation skipped:", evalErr);
        }
      }

      const updated = await db.interviewSession.update({
        where: { id: row.id },
        data: {
          messagesJson: JSON.stringify(finalMessages),
          evaluationJson,
          questionCount: nextQuestionNumber,
          status: nextTurn.shouldEnd ? "COMPLETED" : "ACTIVE",
          endedAt: nextTurn.shouldEnd ? new Date() : null,
        },
      });

      if (nextTurn.shouldEnd && evaluationJson) {
        try {
          await syncStudentReadinessScore(session.user.id);
        } catch (syncErr) {
          console.warn("[api/interview] Readiness sync skipped:", syncErr);
        }
      }

      return NextResponse.json({
        success: true,
        session: serializeSession(updated),
        provider: nextTurn.provider ?? null,
        model: nextTurn.model ?? null,
        evidenceAvailable: nextTurn.evidenceAvailable,
      });
    }

    if (action === "end") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
      if (!sessionId) {
        return NextResponse.json(
          { success: false, error: "sessionId is required." },
          { status: 400 }
        );
      }

      const row = await db.interviewSession.findFirst({
        where: { id: sessionId, userId: session.user.id },
      });
      if (!row) {
        return NextResponse.json(
          { success: false, error: "Interview session not found." },
          { status: 404 }
        );
      }

      const updated = await db.interviewSession.update({
        where: { id: row.id },
        data: {
          status: "COMPLETED",
          endedAt: row.endedAt ?? new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        session: serializeSession(updated),
      });
    }

    if (action === "evaluate") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
      const force = body.force === true;
      if (!sessionId) {
        return NextResponse.json(
          { success: false, error: "sessionId is required." },
          { status: 400 }
        );
      }

      const row = await db.interviewSession.findFirst({
        where: { id: sessionId, userId: session.user.id },
      });
      if (!row) {
        return NextResponse.json(
          { success: false, error: "Interview session not found." },
          { status: 404 }
        );
      }

      const existingEval = parseEvaluation(row.evaluationJson);
      if (existingEval && !force) {
        return NextResponse.json({
          success: true,
          session: serializeSession(row),
          evaluation: existingEval,
        });
      }

      const config: InterviewConfig = {
        interviewType: (VALID_MODES.has(row.interviewType as InterviewMode)
          ? row.interviewType
          : "mixed") as InterviewMode,
        company: row.company,
        jobRole: row.jobRole,
        difficulty: (VALID_LEVELS.has(row.difficulty as InterviewLevel)
          ? row.difficulty
          : "Intermediate") as InterviewLevel,
        durationMinutes: row.durationMinutes,
        maxQuestions: row.maxQuestions,
      };

      const evalRes = await evaluateInterviewSession(config, parseMessages(row.messagesJson));
      if (!evalRes.ok) {
        return NextResponse.json(
          { success: false, error: `Evaluation failed (${evalRes.reason}). Please try again.` },
          { status: 502 }
        );
      }

      const updated = await db.interviewSession.update({
        where: { id: row.id },
        data: {
          evaluationJson: JSON.stringify(evalRes.report),
          status: "COMPLETED",
          endedAt: row.endedAt ?? new Date(),
        },
      });

      try {
        await syncStudentReadinessScore(session.user.id);
      } catch (syncErr) {
        console.warn("[api/interview] Readiness sync skipped:", syncErr);
      }

      return NextResponse.json({
        success: true,
        session: serializeSession(updated),
        evaluation: evalRes.report,
      });
    }

    return NextResponse.json(
      { success: false, error: `Unsupported action "${action}". Use start, answer, end, or evaluate.` },
      { status: 400 }
    );
  } catch (error) {
    console.error("[api/interview POST]", error);
    return NextResponse.json(
      { success: false, error: "Interview operation failed." },
      { status: 500 }
    );
  }
}
