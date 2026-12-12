import { db } from "@/lib/db";
import { PLACEMENT_CATEGORIES, PLACEMENT_QUESTIONS } from "@/lib/placement/placementData";
import { GENERAL_APTITUDE_QUESTIONS } from "@/lib/placement/generalAptitudeData";
import { PlacementCategoryKey } from "@/lib/placement/placementTypes";

export interface CategoryAnalytics {
  categoryId: PlacementCategoryKey;
  name: string;
  attempts: number;
  correct: number;
  uniqueSolved: number;
  totalAvailable: number;
  accuracy: number;
  score: number;
}

export interface AnalyticsInsight {
  area: string;
  score: number;
  detail: string;
}

export interface AnalyticsRecommendation {
  title: string;
  reason: string;
  href: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}

export interface StudentAnalyticsReport {
  userId: string;
  hasActivity: boolean;
  readiness: {
    overall: number;
    aptitude: number;
    logical: number;
    verbal: number;
    dsa: number;
    coreCs: number;
    hr: number;
    programming: number;
    projects: number;
    resume: number;
    interview: number;
  };
  placement: {
    totalAttempts: number;
    correctAttempts: number;
    uniqueSolved: number;
    totalAvailable: number;
    accuracy: number;
    categories: CategoryAnalytics[];
  };
  dsa: {
    totalProblems: number;
    solved: number;
    attempted: number;
    score: number;
  };
  roadmap: {
    topicsCompleted: number;
    topicsTotal: number;
    percent: number;
  };
  strengths: AnalyticsInsight[];
  weaknesses: AnalyticsInsight[];
  recommendations: AnalyticsRecommendation[];
  updatedAt: string;
}

const CATEGORY_LABELS: Record<PlacementCategoryKey, string> = {
  "quantitative-aptitude": "Quantitative Aptitude",
  "logical-reasoning": "Logical Reasoning",
  "verbal-ability": "Verbal Ability",
  "dsa-coding": "DSA & Coding",
  "technical-fundamentals": "Core CS & Technical",
  "hr-interview": "HR & Behavioral",
};

function computeCategoryScore(accuracy: number, uniqueSolved: number, attempts: number): number {
  if (attempts === 0) return 0;
  if (accuracy === 0) return 0;
  const volumeFactor = Math.min(1, uniqueSolved / 5);
  return Math.min(100, Math.round(accuracy * (0.5 + 0.5 * volumeFactor)));
}

/**
 * Aggregates real student performance from PlacementAttempt, UserDsaProgress,
 * UserTopicProgress, ProjectSubmission, Resume, and ReadinessScore.
 * Strictly scoped to the provided userId.
 */
export async function getStudentAnalytics(userId: string): Promise<StudentAnalyticsReport> {
  const [
    attempts,
    dbQuestions,
    dsaProgress,
    dsaTotalProblems,
    topicProgress,
    profile,
    projectSubmissionsCount,
    existingReadiness,
    resumeRecord,
    resumeAssessmentAttempts,
  ] = await Promise.all([
    db.placementAttempt.findMany({
      where: { userId },
      select: { questionId: true, isCorrect: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    db.placementQuestion.findMany({
      where: { isActive: true, isApproved: true },
      select: { id: true, categoryId: true },
    }),
    db.userDsaProgress.findMany({
      where: { userId },
      select: { problemId: true, status: true },
    }),
    db.dsaProblem.count(),
    db.userTopicProgress.findMany({
      where: { userId, isCompleted: true },
      select: { topicId: true },
    }),
    db.profile.findUnique({
      where: { userId },
      select: { careerGoal: true },
    }),
    db.projectSubmission.count({
      where: { userId, status: { in: ["SUBMITTED", "COMPLETED"] } },
    }),
    db.readinessScore.findFirst({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    }),
    db.resume.findFirst({
      where: { userId },
      select: { id: true, updatedAt: true },
    }),
    db.assessmentAttempt.findMany({
      where: { userId, assessment: { type: "RESUME_SKILL_CHECK" } },
      select: { score: true },
      orderBy: { startedAt: "desc" },
      take: 5,
    }),
  ]);

  // Build questionId -> categoryId map from static baseline + DB approved questions
  const questionCategoryMap = new Map<string, PlacementCategoryKey>();
  const categoryTotals = new Map<PlacementCategoryKey, number>();

  for (const cat of PLACEMENT_CATEGORIES) {
    categoryTotals.set(cat.id, 0);
  }

  for (const q of [...PLACEMENT_QUESTIONS, ...GENERAL_APTITUDE_QUESTIONS]) {
    if (q.isApproved === false) continue;
    if (!questionCategoryMap.has(q.id)) {
      categoryTotals.set(q.categoryId, (categoryTotals.get(q.categoryId) || 0) + 1);
    }
    questionCategoryMap.set(q.id, q.categoryId);
  }

  for (const q of dbQuestions) {
    const catId = q.categoryId as PlacementCategoryKey;
    if (!questionCategoryMap.has(q.id)) {
      categoryTotals.set(catId, (categoryTotals.get(catId) || 0) + 1);
    }
    questionCategoryMap.set(q.id, catId);
  }

  // Aggregate placement attempts per category
  const catStats = new Map<
    PlacementCategoryKey,
    { attempts: number; correct: number; solvedIds: Set<string> }
  >();
  for (const cat of PLACEMENT_CATEGORIES) {
    catStats.set(cat.id, { attempts: 0, correct: 0, solvedIds: new Set() });
  }

  const overallSolvedIds = new Set<string>();
  let correctAttempts = 0;

  for (const att of attempts) {
    if (att.isCorrect) {
      correctAttempts += 1;
      overallSolvedIds.add(att.questionId);
    }
    const catId = questionCategoryMap.get(att.questionId);
    if (catId && catStats.has(catId)) {
      const entry = catStats.get(catId)!;
      entry.attempts += 1;
      if (att.isCorrect) {
        entry.correct += 1;
        entry.solvedIds.add(att.questionId);
      }
    }
  }

  const categoryAnalytics: CategoryAnalytics[] = PLACEMENT_CATEGORIES.map((cat) => {
    const stat = catStats.get(cat.id)!;
    const accuracy = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0;
    const uniqueSolved = stat.solvedIds.size;
    const score = computeCategoryScore(accuracy, uniqueSolved, stat.attempts);

    return {
      categoryId: cat.id,
      name: CATEGORY_LABELS[cat.id] || cat.name,
      attempts: stat.attempts,
      correct: stat.correct,
      uniqueSolved,
      totalAvailable: categoryTotals.get(cat.id) || 0,
      accuracy,
      score,
    };
  });

  const getCatScore = (id: PlacementCategoryKey) =>
    categoryAnalytics.find((c) => c.categoryId === id)?.score ?? 0;

  // DSA Sandbox metrics
  const dsaSolved = dsaProgress.filter((p) => p.status === "SOLVED").length;
  const dsaAttempted = dsaProgress.filter((p) => p.status === "ATTEMPTED").length;
  const dsaTarget = Math.max(1, Math.min(dsaTotalProblems || 15, 15));
  const dsaSandboxScore =
    dsaSolved > 0
      ? Math.min(100, Math.round((dsaSolved / dsaTarget) * 100))
      : dsaAttempted > 0
      ? 10
      : 0;

  const placementDsaCat = categoryAnalytics.find((c) => c.categoryId === "dsa-coding");
  const placementDsaScore = placementDsaCat?.score ?? 0;
  const combinedDsaScore =
    dsaSolved > 0 && (placementDsaCat?.attempts ?? 0) > 0
      ? Math.round((dsaSandboxScore + placementDsaScore) / 2)
      : Math.max(dsaSandboxScore, placementDsaScore);

  // Roadmap progress
  let topicsTotal = 0;
  let topicsCompleted = topicProgress.length;
  if (profile?.careerGoal) {
    const careerPath = await db.careerPath.findFirst({
      where: { title: profile.careerGoal },
      include: {
        roadmaps: {
          include: {
            stages: {
              include: { topics: { select: { id: true } } },
            },
          },
        },
      },
    });
    const stageTopics = careerPath?.roadmaps[0]?.stages.flatMap((s) => s.topics) ?? [];
    if (stageTopics.length > 0) {
      topicsTotal = stageTopics.length;
      const trackIds = new Set(stageTopics.map((t) => t.id));
      topicsCompleted = topicProgress.filter((tp) => trackIds.has(tp.topicId)).length;
    }
  }
  if (topicsTotal === 0) {
    topicsTotal = await db.stageTopic.count();
  }
  const roadmapPercent =
    topicsTotal > 0 ? Math.min(100, Math.round((topicsCompleted / topicsTotal) * 100)) : 0;

  // Readiness dimensions (real metrics, 0 when no activity)
  const quantScore = getCatScore("quantitative-aptitude");
  const logicalScore = getCatScore("logical-reasoning");
  const verbalScore = getCatScore("verbal-ability");
  const coreCsScore = getCatScore("technical-fundamentals");
  const hrScore = getCatScore("hr-interview");
  const projectsScore = Math.min(100, projectSubmissionsCount * 35);
  const resumeScore =
    resumeAssessmentAttempts.length > 0
      ? Math.round(
          resumeAssessmentAttempts.reduce((acc, a) => acc + a.score, 0) /
            resumeAssessmentAttempts.length
        )
      : existingReadiness?.resume ?? (resumeRecord ? 15 : 0);
  const interviewScore = existingReadiness?.interview ?? 0;

  const aptitudeDimensions = [quantScore, logicalScore, verbalScore];
  const activeAptitude = aptitudeDimensions.filter((_, idx) => {
    const keys: PlacementCategoryKey[] = [
      "quantitative-aptitude",
      "logical-reasoning",
      "verbal-ability",
    ];
    return (catStats.get(keys[idx])?.attempts ?? 0) > 0;
  });
  const combinedAptitude =
    activeAptitude.length > 0
      ? Math.round(activeAptitude.reduce((a, b) => a + b, 0) / activeAptitude.length)
      : 0;

  const programmingScore =
    logicalScore > 0 || roadmapPercent > 0
      ? Math.round((logicalScore + roadmapPercent) / (logicalScore > 0 && roadmapPercent > 0 ? 2 : 1))
      : 0;

  const overallReadiness = Math.round(
    (quantScore + logicalScore + verbalScore + combinedDsaScore + coreCsScore + hrScore) / 6
  );

  const hasActivity =
    attempts.length > 0 ||
    dsaSolved > 0 ||
    dsaAttempted > 0 ||
    topicsCompleted > 0 ||
    projectSubmissionsCount > 0 ||
    resumeAssessmentAttempts.length > 0;

  // Identify strengths and weaknesses from actual records
  const practicedCategories = categoryAnalytics.filter((c) => c.attempts > 0);
  const strengths: AnalyticsInsight[] = [];
  const weaknesses: AnalyticsInsight[] = [];

  for (const cat of practicedCategories) {
    if (cat.score >= 70) {
      strengths.push({
        area: cat.name,
        score: cat.score,
        detail: `${cat.accuracy}% accuracy across ${cat.attempts} attempt${cat.attempts === 1 ? "" : "s"} (${cat.uniqueSolved} solved)`,
      });
    } else if (cat.score < 60) {
      weaknesses.push({
        area: cat.name,
        score: cat.score,
        detail: `${cat.accuracy}% accuracy across ${cat.attempts} attempt${cat.attempts === 1 ? "" : "s"} — needs targeted practice`,
      });
    }
  }

  if (dsaSolved >= 3) {
    strengths.push({
      area: "DSA Sandbox Problem Solving",
      score: dsaSandboxScore,
      detail: `${dsaSolved} of ${dsaTotalProblems} DSA problems solved`,
    });
  } else if (hasActivity && dsaSolved === 0) {
    weaknesses.push({
      area: "DSA Sandbox Practice",
      score: 0,
      detail: "No DSA Sandbox problems solved yet",
    });
  }

  if (roadmapPercent >= 50) {
    strengths.push({
      area: "Career Roadmap Progress",
      score: roadmapPercent,
      detail: `${topicsCompleted}/${topicsTotal} roadmap topics completed`,
    });
  }

  // Sort strengths descending, weaknesses ascending
  strengths.sort((a, b) => b.score - a.score);
  weaknesses.sort((a, b) => a.score - b.score);

  // Actionable recommendations
  const recommendations: AnalyticsRecommendation[] = [];

  if (!hasActivity) {
    recommendations.push(
      {
        title: "Complete Your First Placement Practice Set",
        reason: "No placement attempts recorded yet. Start with Quantitative Aptitude or TCS NQT practice to establish your baseline.",
        href: "/placement",
        priority: "HIGH",
      },
      {
        title: "Solve Your First DSA Sandbox Problem",
        reason: "Build algorithmic problem-solving momentum in the interactive DSA Sandbox.",
        href: "/dsa",
        priority: "HIGH",
      },
      {
        title: "Continue Your Career Roadmap",
        reason: "Complete your active roadmap stage topics to unlock the ATS Resume Builder.",
        href: "/roadmap",
        priority: "MEDIUM",
      }
    );
  } else {
    const lowestPracticed = [...practicedCategories].sort((a, b) => a.score - b.score)[0];
    if (lowestPracticed && lowestPracticed.score < 70) {
      recommendations.push({
        title: `Strengthen ${lowestPracticed.name}`,
        reason: `Currently at ${lowestPracticed.score}% readiness (${lowestPracticed.accuracy}% accuracy). Practice 5 more questions in this category.`,
        href: "/placement",
        priority: "HIGH",
      });
    }

    const unpracticed = categoryAnalytics.find((c) => c.attempts === 0);
    if (unpracticed) {
      recommendations.push({
        title: `Start ${unpracticed.name} Practice`,
        reason: `You have 0 attempts in ${unpracticed.name}. Building coverage across all 6 placement categories boosts overall readiness.`,
        href: "/placement",
        priority: "MEDIUM",
      });
    }

    if (dsaSolved < 5) {
      recommendations.push({
        title: "Solve More DSA Sandbox Problems",
        reason: `You have solved ${dsaSolved} DSA problem${dsaSolved === 1 ? "" : "s"}. Aim for at least 5 solved problems to strengthen coding rounds.`,
        href: "/dsa",
        priority: dsaSolved === 0 ? "HIGH" : "MEDIUM",
      });
    }

    if (roadmapPercent < 100) {
      recommendations.push({
        title: "Advance Your Roadmap Stage",
        reason: `${topicsCompleted} of ${topicsTotal} topics completed (${roadmapPercent}%). Keep progressing through your track.`,
        href: "/roadmap",
        priority: "LOW",
      });
    }
  }

  return {
    userId,
    hasActivity,
    readiness: {
      overall: overallReadiness,
      aptitude: combinedAptitude,
      logical: logicalScore,
      verbal: verbalScore,
      dsa: combinedDsaScore,
      coreCs: coreCsScore,
      hr: hrScore,
      programming: programmingScore,
      projects: projectsScore,
      resume: resumeScore,
      interview: interviewScore,
    },
    placement: {
      totalAttempts: attempts.length,
      correctAttempts,
      uniqueSolved: overallSolvedIds.size,
      totalAvailable: Array.from(categoryTotals.values()).reduce((a, b) => a + b, 0),
      accuracy: attempts.length > 0 ? Math.round((correctAttempts / attempts.length) * 100) : 0,
      categories: categoryAnalytics,
    },
    dsa: {
      totalProblems: dsaTotalProblems,
      solved: dsaSolved,
      attempted: dsaAttempted,
      score: dsaSandboxScore,
    },
    roadmap: {
      topicsCompleted,
      topicsTotal,
      percent: roadmapPercent,
    },
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
    recommendations: recommendations.slice(0, 4),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Recomputes real student analytics and persists the updated metrics
 * into the existing ReadinessScore table (updating latest row or creating one).
 */
export async function syncStudentReadinessScore(
  userId: string
): Promise<StudentAnalyticsReport> {
  const report = await getStudentAnalytics(userId);

  const existing = await db.readinessScore.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  const data = {
    aptitude: report.readiness.aptitude,
    dsa: report.readiness.dsa,
    coreCs: report.readiness.coreCs,
    programming: report.readiness.programming,
    projects: report.readiness.projects,
    resume: report.readiness.resume,
    interview: report.readiness.interview,
  };

  if (existing) {
    await db.readinessScore.update({
      where: { id: existing.id },
      data,
    });
  } else {
    await db.readinessScore.create({
      data: {
        userId,
        ...data,
      },
    });
  }

  return report;
}
