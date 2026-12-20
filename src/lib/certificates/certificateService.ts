import crypto from "node:crypto";
import QRCode from "qrcode";
import { db } from "@/lib/db";

export interface CertificateRecordDto {
  id: string;
  credentialId: string;
  userId: string;
  careerPathId: string | null;
  courseId: string | null;
  studentName: string;
  courseName: string;
  achievementText: string;
  completionDate: string;
  progressPercent: number;
  assessmentResult: string;
  durationLabel: string;
  issuingAuthority: string;
  issueDate: string;
  verificationUrl: string;
  status: "VALID" | "REVOKED" | string;
  revokedAt: string | null;
  revocationReason: string | null;
  qrDataUrl: string;
}

export interface CertificateEligibilityReport {
  eligible: boolean;
  careerPathId: string | null;
  courseName: string | null;
  studentName: string;
  topicsCompleted: number;
  topicsTotal: number;
  progressPercent: number;
  courseCompleted: boolean;
  assessmentPassed: boolean;
  assessmentResult: string;
  durationLabel: string;
  completionDate: string;
  missingRequirements: string[];
  existingCertificate: CertificateRecordDto | null;
}

export function generateCredentialId(date = new Date()): string {
  const year = date.getUTCFullYear();
  const suffix = crypto.randomBytes(5).toString("hex").toUpperCase();
  return `SF-${year}-${suffix}`;
}

export function resolvePublicOrigin(requestOrigin?: string | null): string {
  const envUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "";
  const candidate = (requestOrigin || envUrl || "http://localhost:3000").trim();
  return candidate.replace(/\/+$/, "");
}

export function buildVerificationPath(credentialId: string): string {
  return `/verify/${encodeURIComponent(credentialId)}`;
}

export function buildVerificationUrl(
  credentialId: string,
  requestOrigin?: string | null
): string {
  const origin = resolvePublicOrigin(requestOrigin);
  return `${origin}${buildVerificationPath(credentialId)}`;
}

export async function generateQrCodeDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 280,
    color: {
      dark: "#0F2744",
      light: "#FFFFFF",
    },
  });
}

function formatDurationLabel(startDate: Date, endDate: Date): string {
  const diffMs = Math.max(0, endDate.getTime() - startDate.getTime());
  const days = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  if (days >= 14) {
    const weeks = Math.round(days / 7);
    return `${weeks} Week${weeks === 1 ? "" : "s"}`;
  }
  return `${days} Day${days === 1 ? "" : "s"}`;
}

function serializeCertificate(
  row: {
    id: string;
    credentialId: string;
    userId: string;
    careerPathId: string | null;
    courseId: string | null;
    studentName: string;
    courseName: string;
    achievementText: string;
    completionDate: Date;
    progressPercent: number;
    assessmentResult: string;
    durationLabel: string;
    issuingAuthority: string;
    issueDate: Date;
    verificationUrl: string;
    status: string;
    revokedAt: Date | null;
    revocationReason: string | null;
  },
  qrDataUrl: string
): CertificateRecordDto {
  return {
    id: row.id,
    credentialId: row.credentialId,
    userId: row.userId,
    careerPathId: row.careerPathId,
    courseId: row.courseId,
    studentName: row.studentName,
    courseName: row.courseName,
    achievementText: row.achievementText,
    completionDate: row.completionDate.toISOString(),
    progressPercent: row.progressPercent,
    assessmentResult: row.assessmentResult,
    durationLabel: row.durationLabel,
    issuingAuthority: row.issuingAuthority,
    issueDate: row.issueDate.toISOString(),
    verificationUrl: row.verificationUrl,
    status: row.status,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    revocationReason: row.revocationReason,
    qrDataUrl,
  };
}

export async function evaluateCertificateEligibility(
  userId: string,
  requestOrigin?: string | null
): Promise<CertificateEligibilityReport> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      profile: {
        select: {
          careerGoal: true,
        },
      },
      userTopicProgress: {
        where: { isCompleted: true },
        select: {
          topicId: true,
          completedAt: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error("User account not found.");
  }

  const studentName =
    user.name?.trim() ||
    user.email.split("@")[0] ||
    "SkillForge Student";

  const careerGoal = user.profile?.careerGoal?.trim() || "";
  let careerPath = careerGoal
    ? await db.careerPath.findFirst({
        where: { title: careerGoal },
        include: {
          roadmaps: {
            include: {
              stages: {
                include: {
                  topics: { select: { id: true } },
                },
              },
            },
          },
        },
      })
    : null;

  if (!careerPath && careerGoal) {
    const normalizedGoal = careerGoal.replace(/-/g, " ").toLowerCase();
    const allPaths = await db.careerPath.findMany({
      include: {
        roadmaps: {
          include: {
            stages: {
              include: {
                topics: { select: { id: true } },
              },
            },
          },
        },
      },
    });
    careerPath =
      allPaths.find(
        (cp) => cp.title.replace(/-/g, " ").toLowerCase() === normalizedGoal
      ) ?? null;
  }

  const roadmap = careerPath?.roadmaps[0] ?? null;
  const trackTopicIds = new Set<string>();
  for (const stage of roadmap?.stages ?? []) {
    for (const topic of stage.topics) {
      trackTopicIds.add(topic.id);
    }
  }

  const completedMap = new Map<string, Date>();
  for (const prog of user.userTopicProgress) {
    if (trackTopicIds.has(prog.topicId)) {
      completedMap.set(prog.topicId, prog.completedAt ?? new Date());
    }
  }

  const topicsTotal = trackTopicIds.size;
  const topicsCompleted = completedMap.size;
  const progressPercent =
    topicsTotal > 0 ? Math.round((topicsCompleted / topicsTotal) * 100) : 0;
  const courseCompleted = topicsTotal > 0 && topicsCompleted === topicsTotal;

  const completedDates = Array.from(completedMap.values()).sort(
    (a, b) => a.getTime() - b.getTime()
  );
  const completionDate =
    completedDates.length > 0
      ? completedDates[completedDates.length - 1]
      : new Date();
  const startDate =
    completedDates.length > 0 && completedDates[0].getTime() < user.createdAt.getTime()
      ? completedDates[0]
      : user.createdAt;
  const durationLabel = formatDurationLabel(startDate, completionDate);

  // Evaluate real assessments from PostgreSQL
  const [assessmentAttempts, placementAttempts, interviewSessions, dsaSolvedCount] =
    await Promise.all([
      db.assessmentAttempt.findMany({
        where: { userId, endedAt: { not: null } },
        orderBy: { score: "desc" },
        take: 5,
        include: {
          assessment: { select: { title: true, type: true } },
        },
      }),
      db.placementAttempt.findMany({
        where: { userId },
        select: { isCorrect: true },
      }),
      db.interviewSession.findMany({
        where: { userId, status: "COMPLETED", evaluationJson: { not: null } },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: { evaluationJson: true },
      }),
      db.userDsaProgress.count({
        where: { userId, status: "SOLVED" },
      }),
    ]);

  let assessmentPassed = false;
  let assessmentResult = "Not Completed";

  const bestAssessment = assessmentAttempts[0];
  if (bestAssessment && bestAssessment.score >= 50) {
    assessmentPassed = true;
    const label =
      bestAssessment.assessment.type === "RESUME_SKILL_CHECK"
        ? "Resume Skill Assessment"
        : bestAssessment.assessment.title;
    assessmentResult = `${bestAssessment.score}% (${label})`;
  } else if (placementAttempts.length >= 5) {
    const correctCount = placementAttempts.filter((a) => a.isCorrect).length;
    const accuracy = Math.round((correctCount / placementAttempts.length) * 100);
    if (accuracy >= 50) {
      assessmentPassed = true;
      assessmentResult = `${accuracy}% (Placement Assessment)`;
    } else {
      assessmentResult = `${accuracy}% (Needs >= 50%)`;
    }
  }

  if (!assessmentPassed && interviewSessions.length > 0) {
    for (const s of interviewSessions) {
      if (!s.evaluationJson) continue;
      try {
        const parsed = JSON.parse(s.evaluationJson) as { overallScore?: number };
        if (typeof parsed.overallScore === "number" && parsed.overallScore >= 50) {
          assessmentPassed = true;
          assessmentResult = `${Math.round(parsed.overallScore)}% (AI Interview Evaluation)`;
          break;
        }
      } catch {
        // Ignore malformed evaluation JSON
      }
    }
  }

  if (!assessmentPassed && dsaSolvedCount >= 2) {
    assessmentPassed = true;
    assessmentResult = `${dsaSolvedCount} Problems Solved (DSA Sandbox)`;
  }

  const missingRequirements: string[] = [];
  if (!careerPath) {
    missingRequirements.push("Select a career path in Onboarding.");
  } else if (!courseCompleted) {
    missingRequirements.push(
      `Complete all roadmap topics for ${careerPath.title} (${topicsCompleted}/${topicsTotal} completed).`
    );
  }
  if (!assessmentPassed) {
    missingRequirements.push(
      "Pass a SkillForge assessment (score >= 50% in Resume Skill Assessment, Placement Practice with >= 5 attempts, AI Interview Evaluation, or solve >= 2 DSA problems)."
    );
  }

  const existingRow = careerPath
    ? await db.certificate.findFirst({
        where: { userId, careerPathId: careerPath.id },
      })
    : null;

  let existingCertificate: CertificateRecordDto | null = null;
  if (existingRow) {
    const fullUrl = buildVerificationUrl(existingRow.credentialId, requestOrigin);
    const qrDataUrl = await generateQrCodeDataUrl(fullUrl);
    existingCertificate = serializeCertificate(
      { ...existingRow, verificationUrl: fullUrl },
      qrDataUrl
    );
  }

  return {
    eligible: Boolean(careerPath && courseCompleted && assessmentPassed),
    careerPathId: careerPath?.id ?? null,
    courseName: careerPath?.title ?? null,
    studentName,
    topicsCompleted,
    topicsTotal,
    progressPercent,
    courseCompleted,
    assessmentPassed,
    assessmentResult,
    durationLabel,
    completionDate: completionDate.toISOString(),
    missingRequirements,
    existingCertificate,
  };
}

export async function issueCertificateForUser(
  userId: string,
  requestOrigin?: string | null
): Promise<{ created: boolean; certificate: CertificateRecordDto }> {
  const eligibility = await evaluateCertificateEligibility(userId, requestOrigin);

  if (eligibility.existingCertificate) {
    return {
      created: false,
      certificate: eligibility.existingCertificate,
    };
  }

  if (!eligibility.eligible || !eligibility.careerPathId || !eligibility.courseName) {
    throw new Error(
      eligibility.missingRequirements.join(" ") ||
        "Certificate eligibility requirements are not yet met."
    );
  }

  let credentialId = generateCredentialId();
  for (let i = 0; i < 4; i++) {
    const clash = await db.certificate.findUnique({
      where: { credentialId },
      select: { id: true },
    });
    if (!clash) break;
    credentialId = generateCredentialId();
  }

  const verificationPath = buildVerificationPath(credentialId);
  const fullVerificationUrl = buildVerificationUrl(credentialId, requestOrigin);

  const created = await db.certificate.create({
    data: {
      credentialId,
      userId,
      careerPathId: eligibility.careerPathId,
      studentName: eligibility.studentName,
      courseName: eligibility.courseName,
      achievementText: `has successfully completed all curriculum modules and passed the required skill assessments for the ${eligibility.courseName} track on SkillForge.`,
      completionDate: new Date(eligibility.completionDate),
      progressPercent: eligibility.progressPercent,
      assessmentResult: eligibility.assessmentResult,
      durationLabel: eligibility.durationLabel,
      issuingAuthority: "Team CODE404",
      verificationUrl: verificationPath,
      status: "VALID",
    },
  });

  const qrDataUrl = await generateQrCodeDataUrl(fullVerificationUrl);
  return {
    created: true,
    certificate: serializeCertificate(
      { ...created, verificationUrl: fullVerificationUrl },
      qrDataUrl
    ),
  };
}

export async function getUserCertificates(
  userId: string,
  requestOrigin?: string | null
): Promise<CertificateRecordDto[]> {
  const rows = await db.certificate.findMany({
    where: { userId },
    orderBy: { issueDate: "desc" },
  });

  return Promise.all(
    rows.map(async (row) => {
      const fullUrl = buildVerificationUrl(row.credentialId, requestOrigin);
      const qrDataUrl = await generateQrCodeDataUrl(fullUrl);
      return serializeCertificate(
        { ...row, verificationUrl: fullUrl },
        qrDataUrl
      );
    })
  );
}

export async function getPublicCertificateByCredentialId(
  credentialId: string,
  requestOrigin?: string | null
): Promise<CertificateRecordDto | null> {
  const cleaned = credentialId.trim();
  if (!cleaned) return null;

  const row = await db.certificate.findUnique({
    where: { credentialId: cleaned },
  });

  if (!row) return null;

  const fullUrl = buildVerificationUrl(row.credentialId, requestOrigin);
  const qrDataUrl = await generateQrCodeDataUrl(fullUrl);
  return serializeCertificate({ ...row, verificationUrl: fullUrl }, qrDataUrl);
}
