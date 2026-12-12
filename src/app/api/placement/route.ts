import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  PLACEMENT_CATEGORIES,
  PLACEMENT_QUESTIONS,
  COMPANY_TRACKS,
} from "@/lib/placement/placementData";
import {
  getAllPlacementQuestions,
  getUserSolvedQuestionIds,
} from "@/lib/placement/placementDb";
import { getStudentAnalytics } from "@/lib/analytics/studentAnalytics";

export async function GET(req: Request) {
  try {
    let session = null;
    try {
      session = await auth();
    } catch {
      session = null;
    }
    const userId = session?.user?.id;

    // Read guest attempts cookie if guest
    let guestAttempts = 0;
    if (!userId) {
      const cookieHeader = req.headers.get("cookie");
      const match = cookieHeader?.match(/(?:^|;\s*)guest_placement_attempts=([^;]*)/);
      if (match) {
        guestAttempts = parseInt(decodeURIComponent(match[1]), 10) || 0;
      }
    }

    let userReadiness = {
      overall: 0,
      aptitude: 0,
      logical: 0,
      verbal: 0,
      dsa: 0,
      coreCs: 0,
    };
    let userProfile = null;
    let userSolvedQuestionIds: string[] = [];

    // Load questions (DB overlay + baseline static fallback)
    const allQuestions = await getAllPlacementQuestions();

    if (userId) {
      const [analytics, profileRecord, solvedIds] = await Promise.all([
        getStudentAnalytics(userId),
        db.profile.findUnique({
          where: { userId },
          select: {
            careerGoal: true,
            college: true,
            degree: true,
            branch: true,
            gradYear: true,
          },
        }),
        getUserSolvedQuestionIds(userId),
      ]);

      userProfile = profileRecord;
      userSolvedQuestionIds = solvedIds;

      userReadiness = {
        overall: analytics.readiness.overall,
        aptitude: analytics.readiness.aptitude,
        logical: analytics.readiness.logical,
        verbal: analytics.readiness.verbal,
        dsa: analytics.readiness.dsa,
        coreCs: analytics.readiness.coreCs,
      };
    }

    // Return sanitized question list (questions with answers for client practice engine)
    return NextResponse.json({
      success: true,
      categories: PLACEMENT_CATEGORIES,
      companies: COMPANY_TRACKS,
      questions: allQuestions,
      solvedQuestionIds: userSolvedQuestionIds,
      readiness: userReadiness,
      userProfile,
      isAuthenticated: !!userId,
      guestAttempts: !userId ? guestAttempts : 0,
      guestLimit: 3,
    });
  } catch (error) {
    console.error("Error in /api/placement:", error);
    // Graceful fallback to static data even if DB query fails
    return NextResponse.json({
      success: true,
      categories: PLACEMENT_CATEGORIES,
      companies: COMPANY_TRACKS,
      questions: PLACEMENT_QUESTIONS,
      readiness: {
        overall: 0,
        aptitude: 0,
        logical: 0,
        verbal: 0,
        dsa: 0,
        coreCs: 0,
      },
      userProfile: null,
      isAuthenticated: false,
    });
  }
}
