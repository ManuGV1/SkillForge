import { Metadata } from "next";
import { cookies } from "next/headers";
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
  getUserPlacementAttemptHistory,
  PlacementAttemptHistoryEntry,
} from "@/lib/placement/placementDb";
import { GENERAL_APTITUDE_QUESTIONS } from "@/lib/placement/generalAptitudeData";
import { getStudentAnalytics } from "@/lib/analytics/studentAnalytics";
import PlacementViewClient from "./PlacementViewClient";

export const metadata: Metadata = {
  title: "Placement Preparation | SkillForge",
  description:
    "Master campus placements with curated practice in Quantitative Aptitude, Logical Reasoning, Verbal Ability, DSA, and Core CS Fundamentals.",
};

export default async function PlacementPage(props: {
  searchParams?: Promise<{ question?: string; q?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;

  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const initialQuestionId = searchParams?.question || searchParams?.q || null;

  let initialGuestAttempts = 0;
  if (!userId) {
    try {
      const cookieStore = await cookies();
      const guestCookie = cookieStore.get("guest_placement_attempts")?.value;
      initialGuestAttempts = guestCookie ? parseInt(guestCookie, 10) || 0 : 0;
    } catch {}
  }

  let readiness = {
    overall: 0,
    aptitude: 0,
    logical: 0,
    verbal: 0,
    dsa: 0,
    coreCs: 0,
  };
  let userProfile = null;
  let userSolvedQuestionIds: string[] = [];
  let userAttemptHistory: PlacementAttemptHistoryEntry[] = [];

  // Fetch placement questions (DB overlay + baseline static fallback)
  const allQuestions = await getAllPlacementQuestions();

  if (userId) {
    try {
      const [analytics, profileRecord, solvedIds, attemptHistory] = await Promise.all([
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
        getUserPlacementAttemptHistory(userId, 30),
      ]);

      userProfile = profileRecord;
      userSolvedQuestionIds = solvedIds;
      userAttemptHistory = attemptHistory;

      readiness = {
        overall: analytics.readiness.overall,
        aptitude: analytics.readiness.aptitude,
        logical: analytics.readiness.logical,
        verbal: analytics.readiness.verbal,
        dsa: analytics.readiness.dsa,
        coreCs: analytics.readiness.coreCs,
      };
    } catch (e) {
      console.error("Error fetching user placement profile:", e);
    }
  }

  return (
    <PlacementViewClient
      categories={PLACEMENT_CATEGORIES}
      companies={COMPANY_TRACKS}
      initialQuestions={allQuestions}
      initialReadiness={readiness}
      userProfile={userProfile}
      isAuthenticated={!!userId}
      initialQuestionId={initialQuestionId}
      initialGuestAttempts={initialGuestAttempts}
      initialSolvedQuestionIds={userSolvedQuestionIds}
      generalAptitudeQuestions={GENERAL_APTITUDE_QUESTIONS}
      initialAttemptHistory={userAttemptHistory}
    />
  );
}
