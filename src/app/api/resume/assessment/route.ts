import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  extractResumeProfile,
  extractTextFromUploadedBuffer,
  generateResumeAssessment,
  evaluateResumeAssessment,
  AssessmentDifficulty,
  ResumeAssessmentQuestion,
} from "@/lib/resume/resumeAssessment";
import { syncStudentReadinessScore } from "@/lib/analytics/studentAnalytics";
import { ResumeData } from "@/components/resume/ResumePreview";

const RESUME_ASSESSMENT_TYPE = "RESUME_SKILL_CHECK";

async function getOrCreateResumeAssessmentRecord() {
  const existing = await db.assessment.findFirst({
    where: { type: RESUME_ASSESSMENT_TYPE },
  });
  if (existing) return existing;

  return db.assessment.create({
    data: {
      title: "SkillForge Resume-Based Skill Assessment",
      duration: 15,
      totalQuestions: 8,
      type: RESUME_ASSESSMENT_TYPE,
    },
  });
}

function parseResumeRecordToData(r: {
  title: string;
  templateId: string;
  fullName: string;
  email: string;
  phone: string | null;
  location: string | null;
  headline: string | null;
  summary: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  skillsJson: string | null;
  educationJson: string | null;
  experienceJson: string | null;
  projectsJson: string | null;
}): Partial<ResumeData> {
  const safeParse = (s: string | null) => {
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return {
    title: r.title,
    fullName: r.fullName,
    email: r.email,
    phone: r.phone || "",
    location: r.location || "",
    headline: r.headline || "",
    summary: r.summary || "",
    githubUrl: r.githubUrl || "",
    linkedinUrl: r.linkedinUrl || "",
    portfolioUrl: r.portfolioUrl || "",
    skills: safeParse(r.skillsJson),
    education: safeParse(r.educationJson),
    experience: safeParse(r.experienceJson),
    projects: safeParse(r.projectsJson),
  };
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const attempts = await db.assessmentAttempt.findMany({
      where: {
        userId,
        assessment: { type: RESUME_ASSESSMENT_TYPE },
      },
      orderBy: { startedAt: "desc" },
      take: 15,
      include: {
        results: {
          select: {
            questionId: true,
            selectedOption: true,
            isCorrect: true,
          },
        },
      },
    });

    const history = attempts.map((att) => {
      const total = att.results.length;
      const correct = att.results.filter((r) => r.isCorrect).length;
      const skillsTested = Array.from(
        new Set(
          att.results
            .map((r) => r.questionId.split("|")[1] || "")
            .filter(Boolean)
        )
      );

      return {
        id: att.id,
        score: att.score,
        totalQuestions: total,
        correctCount: correct,
        skillsTested,
        startedAt: att.startedAt.toISOString(),
        endedAt: att.endedAt ? att.endedAt.toISOString() : null,
      };
    });

    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
    );

    return NextResponse.json({
      success: true,
      history,
      aiConfigured,
    });
  } catch (err) {
    console.error("[api/resume/assessment GET] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load resume assessment history" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }
    const userId = session.user.id;

    const contentType = req.headers.get("content-type") || "";

    // Handle multipart PDF / TXT resume upload for skill extraction
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: "No resume file uploaded" },
          { status: 400 }
        );
      }

      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { success: false, error: "File size exceeds 5 MB limit" },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const { text, warning } = extractTextFromUploadedBuffer(buffer, file.name);

      const savedResume = await db.resume.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });
      const baseResume = savedResume ? parseResumeRecordToData(savedResume) : null;
      const profile = extractResumeProfile(baseResume, text);

      return NextResponse.json({
        success: true,
        profile,
        extractedText: text,
        warning,
      });
    }

    const body = await req.json();
    const action = body?.action;

    if (action === "extract") {
      const savedResume = await db.resume.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });
      const resumeData: Partial<ResumeData> | null =
        body?.resumeData || (savedResume ? parseResumeRecordToData(savedResume) : null);
      const rawText = typeof body?.rawText === "string" ? body.rawText : undefined;

      const profile = extractResumeProfile(resumeData, rawText);
      return NextResponse.json({ success: true, profile });
    }

    if (action === "generate") {
      const savedResume = await db.resume.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });
      const resumeData: Partial<ResumeData> | null =
        body?.resumeData || (savedResume ? parseResumeRecordToData(savedResume) : null);
      const rawText = typeof body?.rawText === "string" ? body.rawText : undefined;
      const profile = extractResumeProfile(resumeData, rawText);

      const selectedSkills: string[] = Array.isArray(body?.selectedSkills)
        ? body.selectedSkills.filter((s: unknown) => typeof s === "string")
        : profile.allSkills;

      if (selectedSkills.length === 0 && profile.projects.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error:
              "No skills or projects found in your resume. Add skills in the Resume Editor or paste your resume text first.",
          },
          { status: 400 }
        );
      }

      const difficulty: AssessmentDifficulty | "ALL" = ["ALL", "EASY", "MEDIUM", "HARD"].includes(
        body?.difficulty
      )
        ? body.difficulty
        : "ALL";

      const maxQuestions = Math.min(12, Math.max(4, Number(body?.maxQuestions) || 8));

      const generated = await generateResumeAssessment({
        profile,
        selectedSkills,
        difficulty,
        maxQuestions,
      });

      return NextResponse.json({
        success: true,
        profile,
        ...generated,
      });
    }

    if (action === "submit") {
      const questions: ResumeAssessmentQuestion[] = Array.isArray(body?.questions)
        ? body.questions
        : [];
      const answers: Record<string, number> =
        body?.answers && typeof body.answers === "object" ? body.answers : {};

      if (questions.length === 0) {
        return NextResponse.json(
          { success: false, error: "No assessment questions submitted" },
          { status: 400 }
        );
      }

      const aiConfigured = Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
      );

      const evaluation = evaluateResumeAssessment({
        questions,
        answers,
        aiConfigured,
      });

      const assessmentRecord = await getOrCreateResumeAssessmentRecord();
      const attempt = await db.assessmentAttempt.create({
        data: {
          userId,
          assessmentId: assessmentRecord.id,
          score: evaluation.score,
          startedAt: body?.startedAt ? new Date(body.startedAt) : new Date(),
          endedAt: new Date(),
          results: {
            create: evaluation.questionFeedback.map((fb) => ({
              // Encode questionId|skill|difficulty so history shows per-skill breakdown without extra tables
              questionId: `${fb.questionId}|${fb.skill}|${fb.difficulty}`,
              selectedOption: String(fb.selectedAnswer),
              isCorrect: fb.isCorrect,
            })),
          },
        },
      });

      const synced = await syncStudentReadinessScore(userId);

      return NextResponse.json({
        success: true,
        attemptId: attempt.id,
        evaluation,
        updatedResumeReadiness: synced.readiness.resume,
        overallReadiness: synced.readiness.overall,
      });
    }

    return NextResponse.json(
      { success: false, error: "Unsupported assessment action" },
      { status: 400 }
    );
  } catch (err) {
    console.error("[api/resume/assessment POST] error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
