import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLACEMENT_QUESTIONS } from "@/lib/placement/placementData";
import { GENERAL_APTITUDE_QUESTIONS } from "@/lib/placement/generalAptitudeData";
import { getPlacementQuestionById } from "@/lib/placement/placementDb";
import { syncStudentReadinessScore } from "@/lib/analytics/studentAnalytics";

export async function POST(req: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const answers = Array.isArray(body?.answers) ? body.answers : [];

    if (answers.length === 0) {
      return NextResponse.json(
        { success: false, error: "No answers provided" },
        { status: 400 }
      );
    }

    const staticMap = new Map<string, number>();
    for (const q of [...PLACEMENT_QUESTIONS, ...GENERAL_APTITUDE_QUESTIONS]) {
      staticMap.set(q.id, Number(q.correctAnswer));
    }

    const rowsToCreate: Array<{
      userId: string;
      questionId: string;
      selectedAnswer: number;
      isCorrect: boolean;
    }> = [];

    for (const item of answers) {
      const qId = typeof item?.questionId === "string" ? item.questionId : "";
      const selected = Number(item?.selectedAnswerIndex);
      if (!qId || Number.isNaN(selected)) continue;

      let correctAns = staticMap.get(qId);
      if (correctAns === undefined) {
        const dbQ = await getPlacementQuestionById(qId);
        if (dbQ) correctAns = Number(dbQ.correctAnswer);
      }
      if (correctAns === undefined) continue;

      rowsToCreate.push({
        userId,
        questionId: qId,
        selectedAnswer: selected,
        isCorrect: selected === correctAns,
      });
    }

    if (rowsToCreate.length > 0) {
      await db.placementAttempt.createMany({ data: rowsToCreate });
    }

    const solvedRecords = await db.placementAttempt.findMany({
      where: { userId, isCorrect: true },
      select: { questionId: true },
      distinct: ["questionId"],
    });
    const solvedQuestionIds = solvedRecords.map((r) => r.questionId);

    const synced = await syncStudentReadinessScore(userId);

    return NextResponse.json({
      success: true,
      recordedCount: rowsToCreate.length,
      solvedQuestionIds,
      updatedReadiness: {
        overall: synced.readiness.overall,
        aptitude: synced.readiness.aptitude,
        logical: synced.readiness.logical,
        verbal: synced.readiness.verbal,
        dsa: synced.readiness.dsa,
        coreCs: synced.readiness.coreCs,
      },
    });
  } catch (err) {
    console.error("[api/placement/practice/batch] error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
