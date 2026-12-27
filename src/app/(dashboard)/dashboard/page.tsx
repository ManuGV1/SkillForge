import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  UserCheck,
  Settings,
  BookOpen,
  ChevronRight,
  Map,
  FileText,
  Briefcase,
  Target,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Code2,
  ArrowUpRight,
  Video,
} from "lucide-react";
import { getStudentAnalytics } from "@/lib/analytics/studentAnalytics";
import SuperAdminDashboard from "@/components/admin/SuperAdminDashboard";

export default async function DashboardPage() {
  const session = await auth();

  if (!session || !session.user) {
    redirect("/login");
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
      profile: true,
      role: true,
      userTopicProgress: {
        where: { isCompleted: true },
      },
    },
  });

  if (!user) {
    redirect("/login");
  }

  if (user.role?.name?.toUpperCase() === "SUPER_ADMIN") {
    return (
      <SuperAdminDashboard
        operatorEmail={user.email}
        operatorName={user.name}
      />
    );
  }

  const profile = user.profile;

  // Send first-time users to choose a specialization
  if (!profile?.careerGoal) {
    redirect("/onboarding");
  }

  // Load the roadmap for this user's career goal
  let careerPath = await db.careerPath.findFirst({
    where: { title: profile.careerGoal },
    include: {
      roadmaps: {
        include: {
          stages: {
            orderBy: { position: "asc" },
            include: {
              topics: {
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (!careerPath) {
    const targetTitle = profile.careerGoal.replace("-", " ").toLowerCase();
    const allPaths = await db.careerPath.findMany({
      include: {
        roadmaps: {
          include: {
            stages: {
              orderBy: { position: "asc" },
              include: {
                topics: {
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });
    careerPath =
      allPaths.find(
        (cp) => cp.title.replace("-", " ").toLowerCase() === targetTitle
      ) ?? null;
  }

  const roadmap = careerPath?.roadmaps[0] ?? null;
  const stages = roadmap?.stages ?? [];

  // Compute completed topic IDs for this user
  const completedTopicIds = new Set(
    user.userTopicProgress.map((p) => p.topicId)
  );

  // Per-stage completion info
  const stageProgress = stages.map((stage) => {
    const total = stage.topics.length;
    const completed = stage.topics.filter((t) =>
      completedTopicIds.has(t.id)
    ).length;
    return {
      id: stage.id,
      title: stage.title,
      position: stage.position,
      total,
      completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  // A stage is unlocked if all previous stages are fully complete
  const stagesWithLock = stageProgress.map((stage, idx) => {
    const isUnlocked =
      idx === 0 ||
      stageProgress.slice(0, idx).every((s) => s.percent === 100);
    return { ...stage, isUnlocked };
  });

  const overallPercent =
    stageProgress.length > 0
      ? Math.round(
          stageProgress.reduce((acc, s) => acc + s.percent, 0) /
            stageProgress.length
        )
      : 0;

  // Find the active (first incomplete unlocked) stage
  const activeStage =
    stagesWithLock.find((s) => s.isUnlocked && s.percent < 100) ??
    stagesWithLock[stagesWithLock.length - 1];

  const stageLabels = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"];
  const analytics = await getStudentAnalytics(user.id);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-border-sharp pb-6 gap-4">
        <div>
          <span className="font-mono text-[9px] text-primary font-bold uppercase tracking-wider">
            STUDENT DASHBOARD
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-text-main mt-1">
            WELCOME BACK, {user.name?.toUpperCase() || "BUILDER"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-text-sub uppercase border border-border-sharp px-3 py-1 rounded-sm bg-bg-surface/50">
            Role: {user.role?.name || "STUDENT"}
          </span>
          <Link
            href="/profile"
            className="inline-flex items-center justify-center border border-border-sharp hover:bg-bg-surface text-text-main font-sans text-xs font-semibold px-4 py-2 rounded-sm gap-1.5 transition-colors focus:outline-none"
          >
            <Settings className="h-3.5 w-3.5" />
            Edit Profile
          </Link>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left 2 columns */}
        <div className="lg:col-span-2 space-y-8">
          {/* Active Track Banner */}
          <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <UserCheck className="h-6 w-6 text-success shrink-0" />
                <div className="flex flex-col">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider">
                    ACTIVE TRACK
                  </span>
                  <h3 className="font-display text-lg font-bold text-text-main">
                    {profile.careerGoal}
                  </h3>
                </div>
              </div>
              <Link
                href="/roadmap"
                className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wide px-4 py-2 rounded-sm transition-colors focus:outline-none"
              >
                <Map className="h-3.5 w-3.5" />
                View Roadmap
              </Link>
            </div>

            {/* Placement Preparation Feature Card */}
            <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[9px] text-primary font-bold uppercase tracking-wider">
                  CAMPUS RECRUITMENT & INTERVIEWS
                </span>
                <h3 className="font-display text-base font-bold text-text-main">
                  Placement Preparation Hub
                </h3>
                <p className="font-sans text-xs text-text-sub max-w-lg">
                  Practice 5 core categories: Quantitative Aptitude, Logical Reasoning, Verbal, DSA, and Technical Fundamentals with company tracks for TCS, Infosys, Amazon & more.
                </p>
              </div>
              <Link
                href="/placement"
                className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wide px-4 py-2.5 rounded-sm transition-colors shrink-0"
              >
                <Briefcase className="h-3.5 w-3.5" />
                Practice Now
              </Link>
            </div>

            {/* Overall progress bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-mono text-[10px] text-text-sub uppercase tracking-wider">
                  Overall Progress
                </span>
                <span className="font-mono text-[10px] text-primary font-bold">
                  {overallPercent}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-bg-base rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-500"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Roadmap Stages Pipeline */}
          <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm space-y-6">
            <h3 className="font-display text-sm font-semibold tracking-wider text-text-main uppercase border-b border-border-sharp/40 pb-3">
              YOUR ROADMAP PIPELINE
            </h3>

            {stagesWithLock.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <p className="font-sans text-sm text-text-sub">
                  Roadmap content is loading. Check back soon.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {stagesWithLock.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className={`flex items-center justify-between p-4 border rounded-sm transition-all ${
                      !stage.isUnlocked
                        ? "bg-bg-base/40 border-border-sharp/40 opacity-50"
                        : stage.id === activeStage?.id
                        ? "bg-bg-base border-primary/30"
                        : "bg-bg-base border-border-sharp"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 border text-[10px] font-mono font-bold ${
                          stage.percent === 100
                            ? "bg-success/10 border-success/30 text-success"
                            : stage.id === activeStage?.id
                            ? "bg-primary/10 border-primary/30 text-primary"
                            : "bg-bg-surface border-border-sharp text-text-sub"
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-sans text-sm font-semibold truncate ${
                              stage.isUnlocked
                                ? "text-text-main"
                                : "text-text-dim"
                            }`}
                          >
                            {stage.title}
                          </span>
                          <span className="font-mono text-[9px] text-text-sub border border-border-sharp/60 px-1.5 py-0.5 rounded-sm shrink-0">
                            {stageLabels[idx] ?? `STAGE ${idx + 1}`}
                          </span>
                        </div>
                        {stage.isUnlocked && stage.total > 0 && (
                          <span className="font-mono text-[10px] text-text-sub">
                            {stage.completed}/{stage.total} topics
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {!stage.isUnlocked ? (
                        <span className="font-mono text-[10px] text-text-sub uppercase">
                          LOCKED
                        </span>
                      ) : stage.percent === 100 ? (
                        <span className="font-mono text-[10px] text-success uppercase">
                          COMPLETE
                        </span>
                      ) : stage.id === activeStage?.id ? (
                        <span className="font-mono text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded-sm uppercase">
                          IN PROGRESS
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-text-sub uppercase">
                          PENDING
                        </span>
                      )}
                      {stage.isUnlocked && (
                        <Link
                          href="/roadmap"
                          className="text-text-sub hover:text-text-main transition-colors"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Performance & Readiness Analytics */}
          <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-sharp/40 pb-3">
              <div>
                <span className="font-mono text-[9px] text-primary font-bold uppercase tracking-wider">
                  UNIFIED ANALYTICS
                </span>
                <h3 className="font-display text-sm font-semibold tracking-wider text-text-main uppercase mt-0.5">
                  PERFORMANCE &amp; READINESS
                </h3>
              </div>
              <Link
                href="/placement"
                className="font-mono text-[10px] text-primary hover:text-primary-dim uppercase tracking-wider inline-flex items-center gap-1"
              >
                Practice Hub <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            {/* Top 4 KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-sm bg-bg-base border border-border-sharp space-y-1">
                <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1">
                  <Target className="h-3 w-3 text-primary" /> Readiness
                </span>
                <p className="font-display text-xl font-black text-primary">
                  {analytics.readiness.overall}%
                </p>
                <span className="font-mono text-[10px] text-text-dim block">
                  {analytics.hasActivity ? "Calculated from activity" : "No attempts yet"}
                </span>
              </div>

              <div className="p-3.5 rounded-sm bg-bg-base border border-border-sharp space-y-1">
                <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-emerald-400" /> Accuracy
                </span>
                <p className="font-display text-xl font-black text-text-main">
                  {analytics.placement.accuracy}%
                </p>
                <span className="font-mono text-[10px] text-text-dim block">
                  {analytics.placement.uniqueSolved} solved / {analytics.placement.totalAttempts} tries
                </span>
              </div>

              <div className="p-3.5 rounded-sm bg-bg-base border border-border-sharp space-y-1">
                <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1">
                  <Code2 className="h-3 w-3 text-purple-400" /> DSA Sandbox
                </span>
                <p className="font-display text-xl font-black text-text-main">
                  {analytics.dsa.solved}
                  <span className="text-xs font-mono text-text-sub font-normal">
                    /{analytics.dsa.totalProblems}
                  </span>
                </p>
                <span className="font-mono text-[10px] text-text-dim block">
                  Problems solved
                </span>
              </div>

              <div className="p-3.5 rounded-sm bg-bg-base border border-border-sharp space-y-1">
                <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1">
                  <Map className="h-3 w-3 text-amber-400" /> Roadmap
                </span>
                <p className="font-display text-xl font-black text-text-main">
                  {analytics.roadmap.percent}%
                </p>
                <span className="font-mono text-[10px] text-text-dim block">
                  {analytics.roadmap.topicsCompleted}/{analytics.roadmap.topicsTotal} topics
                </span>
              </div>
            </div>

            {/* Resume Assessment & AI Interview Unified Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href="/resume"
                className="p-3.5 rounded-sm bg-bg-base border border-border-sharp hover:border-primary/50 transition-colors space-y-2 group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="h-3 w-3 text-primary" /> Resume Skill Assessment
                  </span>
                  <ArrowUpRight className="h-3 w-3 text-text-sub group-hover:text-primary" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-xl font-black text-text-main">
                    {analytics.resumeAssessment.latestScore !== null
                      ? `${analytics.resumeAssessment.latestScore}%`
                      : "—"}
                  </p>
                  <span className="font-mono text-[10px] text-text-dim">
                    {analytics.resumeAssessment.attemptsCount > 0
                      ? `Avg ${analytics.resumeAssessment.averageScore}% · ${analytics.resumeAssessment.attemptsCount} check${analytics.resumeAssessment.attemptsCount === 1 ? "" : "s"}`
                      : "No assessments yet"}
                  </span>
                </div>
              </Link>

              <Link
                href="/interview"
                className="p-3.5 rounded-sm bg-bg-base border border-border-sharp hover:border-primary/50 transition-colors space-y-2 group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider flex items-center gap-1.5">
                    <Video className="h-3 w-3 text-primary" /> AI Mock Interview
                  </span>
                  <ArrowUpRight className="h-3 w-3 text-text-sub group-hover:text-primary" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-xl font-black text-text-main">
                    {analytics.interview.latestScore !== null
                      ? `${analytics.interview.latestScore}%`
                      : "—"}
                  </p>
                  <span className="font-mono text-[10px] text-text-dim">
                    {analytics.interview.evaluatedSessions > 0
                      ? `Avg ${analytics.interview.averageScore}% · ${analytics.interview.evaluatedSessions} evaluated`
                      : analytics.interview.totalSessions > 0
                        ? `${analytics.interview.totalSessions} session${analytics.interview.totalSessions === 1 ? "" : "s"} in progress`
                        : "No interviews yet"}
                  </span>
                </div>
              </Link>
            </div>

            {/* Improvement Trends */}
            <div className="space-y-2.5">
              <span className="font-mono text-[10px] text-text-sub uppercase tracking-wider block">
                Improvement Trends
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/80 space-y-1">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider block">
                    Aptitude &amp; Placement
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-text-main">
                      {analytics.trends.placement.recentAccuracy !== null
                        ? `${analytics.trends.placement.recentAccuracy}%`
                        : "—"}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        analytics.trends.placement.delta === null
                          ? "text-text-dim"
                          : analytics.trends.placement.delta >= 0
                            ? "text-emerald-400"
                            : "text-amber-400"
                      }`}
                    >
                      {analytics.trends.placement.delta !== null
                        ? `${analytics.trends.placement.delta >= 0 ? "+" : ""}${analytics.trends.placement.delta}%`
                        : analytics.trends.placement.sampleSize > 0
                          ? "Baseline"
                          : "No data"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-text-dim block">
                    {analytics.trends.placement.sampleSize >= 4
                      ? `Recent vs earlier (${analytics.trends.placement.sampleSize} tries)`
                      : "Need 4+ attempts for trend"}
                  </span>
                </div>

                <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/80 space-y-1">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider block">
                    Resume Assessment
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-text-main">
                      {analytics.trends.resumeAssessment.latestScore !== null
                        ? `${analytics.trends.resumeAssessment.latestScore}%`
                        : "—"}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        analytics.trends.resumeAssessment.delta === null
                          ? "text-text-dim"
                          : analytics.trends.resumeAssessment.delta >= 0
                            ? "text-emerald-400"
                            : "text-amber-400"
                      }`}
                    >
                      {analytics.trends.resumeAssessment.delta !== null
                        ? `${analytics.trends.resumeAssessment.delta >= 0 ? "+" : ""}${analytics.trends.resumeAssessment.delta}%`
                        : analytics.trends.resumeAssessment.attemptsCount > 0
                          ? "Baseline"
                          : "No data"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-text-dim block">
                    {analytics.trends.resumeAssessment.attemptsCount >= 2
                      ? `Latest vs previous (${analytics.trends.resumeAssessment.attemptsCount} checks)`
                      : "Need 2+ checks for trend"}
                  </span>
                </div>

                <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/80 space-y-1">
                  <span className="font-mono text-[9px] text-text-sub uppercase tracking-wider block">
                    AI Interview
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-text-main">
                      {analytics.trends.interview.latestScore !== null
                        ? `${analytics.trends.interview.latestScore}%`
                        : "—"}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        analytics.trends.interview.delta === null
                          ? "text-text-dim"
                          : analytics.trends.interview.delta >= 0
                            ? "text-emerald-400"
                            : "text-amber-400"
                      }`}
                    >
                      {analytics.trends.interview.delta !== null
                        ? `${analytics.trends.interview.delta >= 0 ? "+" : ""}${analytics.trends.interview.delta}%`
                        : analytics.trends.interview.evaluatedCount > 0
                          ? "Baseline"
                          : "No data"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-text-dim block">
                    {analytics.trends.interview.evaluatedCount >= 2
                      ? `Latest vs previous (${analytics.trends.interview.evaluatedCount} runs)`
                      : "Need 2+ interviews for trend"}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="space-y-3">
              <span className="font-mono text-[10px] text-text-sub uppercase tracking-wider block">
                Placement Category Readiness
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analytics.placement.categories.map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="p-3 rounded-sm bg-bg-base border border-border-sharp/80 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-sans font-semibold text-text-main truncate pr-2">
                        {cat.name}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                        {cat.score}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-500"
                        style={{ width: `${cat.score}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px] text-text-dim">
                      <span>{cat.attempts} attempts</span>
                      <span>{cat.accuracy}% accuracy</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Strengths & Weaknesses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-sm bg-bg-base border border-border-sharp space-y-2.5">
                <span className="font-mono text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Strengths
                </span>
                {analytics.strengths.length === 0 ? (
                  <p className="font-sans text-xs text-text-dim leading-relaxed">
                    Complete placement questions or DSA problems to surface your strongest areas.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {analytics.strengths.map((s) => (
                      <li key={s.area} className="text-xs border-l-2 border-emerald-500/60 pl-2.5">
                        <span className="font-semibold text-text-main block">
                          {s.area} ({s.score}%)
                        </span>
                        <span className="text-[11px] text-text-dim">{s.detail}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="p-4 rounded-sm bg-bg-base border border-border-sharp space-y-2.5">
                <span className="font-mono text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Focus Areas
                </span>
                {analytics.weaknesses.length === 0 ? (
                  <p className="font-sans text-xs text-text-dim leading-relaxed">
                    {analytics.hasActivity
                      ? "No low-scoring categories detected yet. Keep practicing to test harder questions."
                      : "Start practicing to identify topics that need improvement."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {analytics.weaknesses.map((w) => (
                      <li key={w.area} className="text-xs border-l-2 border-amber-500/60 pl-2.5">
                        <span className="font-semibold text-text-main block">
                          {w.area} ({w.score}%)
                        </span>
                        <span className="text-[11px] text-text-dim">{w.detail}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Actionable Recommendations */}
            <div className="space-y-2.5">
              <span className="font-mono text-[10px] text-text-sub uppercase tracking-wider block">
                Recommended Next Steps
              </span>
              <div className="space-y-2">
                {analytics.recommendations.map((rec) => (
                  <Link
                    key={rec.title}
                    href={rec.href}
                    className="flex items-center justify-between gap-3 p-3 rounded-sm bg-bg-base border border-border-sharp hover:border-primary/50 transition-colors group"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-sm uppercase ${
                            rec.priority === "HIGH"
                              ? "bg-primary/20 text-primary border border-primary/30"
                              : rec.priority === "MEDIUM"
                              ? "bg-amber-950/50 text-amber-300 border border-amber-800/40"
                              : "bg-bg-surface text-text-sub border border-border-sharp"
                          }`}
                        >
                          {rec.priority}
                        </span>
                        <span className="font-sans text-xs font-semibold text-text-main truncate group-hover:text-primary transition-colors">
                          {rec.title}
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-text-dim truncate">
                        {rec.reason}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-text-sub group-hover:text-primary shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-8">
          {/* Profile Overview */}
          <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm space-y-4">
            <h3 className="font-display text-sm font-semibold tracking-wider text-text-main uppercase border-b border-border-sharp/40 pb-3">
              PROFILE OVERVIEW
            </h3>
            <div className="space-y-3 font-sans text-xs">
              <div className="flex justify-between border-b border-border-sharp/20 pb-2">
                <span className="text-text-sub">Name:</span>
                <span className="text-text-main font-medium">{user.name}</span>
              </div>
              <div className="flex justify-between border-b border-border-sharp/20 pb-2">
                <span className="text-text-sub">Email:</span>
                <span className="text-text-main font-medium truncate max-w-[140px]">
                  {user.email}
                </span>
              </div>
              <div className="flex justify-between border-b border-border-sharp/20 pb-2">
                <span className="text-text-sub">College:</span>
                <span className="text-text-main font-medium">
                  {profile?.college || "Not set"}
                </span>
              </div>
              <div className="flex justify-between border-b border-border-sharp/20 pb-2">
                <span className="text-text-sub">Degree:</span>
                <span className="text-text-main font-medium">
                  {profile?.degree || "Not set"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-sub">Grad Year:</span>
                <span className="text-text-main font-medium">
                  {profile?.gradYear || "Not set"}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="border border-border-sharp bg-bg-surface p-6 rounded-sm space-y-3">
            <h3 className="font-display text-sm font-semibold tracking-wider text-text-main uppercase border-b border-border-sharp/40 pb-3 mb-2">
              QUICK LINKS
            </h3>
            <Link
              href="/roadmap"
              className="flex items-center justify-between w-full py-2.5 px-3 bg-bg-base hover:bg-bg-elevated border border-border-sharp text-text-main text-xs font-semibold uppercase tracking-wider rounded-sm transition-all focus:outline-none"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                My Roadmap
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-text-sub" />
            </Link>
            <Link
              href="/placement"
              className="flex items-center justify-between w-full py-2.5 px-3 bg-bg-base hover:bg-bg-elevated border border-primary/40 text-text-main text-xs font-semibold uppercase tracking-wider rounded-sm transition-all focus:outline-none"
            >
              <span className="flex items-center gap-2">
                <Briefcase className="h-3.5 w-3.5 text-primary" />
                Placement Prep
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-primary" />
            </Link>
            <Link
              href="/resume"
              className="flex items-center justify-between w-full py-2.5 px-3 bg-bg-base hover:bg-bg-elevated border border-amber-800/40 text-text-main text-xs font-semibold uppercase tracking-wider rounded-sm transition-all focus:outline-none"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-primary" />
                Placement Resume
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-primary" />
            </Link>
            <Link
              href="/profile"
              className="flex items-center justify-between w-full py-2.5 px-3 bg-bg-base hover:bg-bg-elevated border border-border-sharp text-text-main text-xs font-semibold uppercase tracking-wider rounded-sm transition-all focus:outline-none"
            >
              <span className="flex items-center gap-2">
                <Settings className="h-3.5 w-3.5 text-text-sub" />
                Edit Profile
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-text-sub" />
            </Link>
            <Link
              href="/about"
              className="flex items-center justify-between w-full py-2.5 px-3 bg-bg-base hover:bg-bg-elevated border border-border-sharp text-text-main text-xs font-semibold uppercase tracking-wider rounded-sm transition-all focus:outline-none"
            >
              <span className="flex items-center gap-2">
                <Map className="h-3.5 w-3.5 text-text-sub" />
                Meet Code404 Team
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-text-sub" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
