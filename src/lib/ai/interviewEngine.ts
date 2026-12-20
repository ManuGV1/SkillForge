import { db } from "@/lib/db";
import { generateAiText, type AiProviderName } from "./aiProvider";
import {
  retrieveGroundedContext,
  type RagSourceReference,
  type RetrievedChunk,
} from "./ragPipeline";

export type InterviewMode = "resume" | "company" | "technical" | "hr" | "mixed";
export type InterviewLevel = "Beginner" | "Intermediate" | "Advanced";

export interface InterviewConfig {
  interviewType: InterviewMode;
  company: string | null; // null or "GENERAL" means no single company filter
  jobRole: string;
  difficulty: InterviewLevel;
  durationMinutes: number;
  maxQuestions: number;
}

export interface PrivateResumeSnapshot {
  source: "saved" | "upload" | "none";
  title: string | null;
  candidateName?: string | null;
  hasExtractedText?: boolean;
  summaryText: string;
}

export interface InterviewTurnMessage {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  createdAt: string;
  questionNumber?: number;
  isIntroduction?: boolean;
  ragSources?: RagSourceReference[];
}

export interface InterviewTurnOutput {
  content: string;
  ragSources: RagSourceReference[];
  evidenceAvailable: boolean;
  shouldEnd: boolean;
  provider?: AiProviderName;
  model?: string;
}

export function getMaxQuestionsForDuration(durationMinutes: number): number {
  if (durationMinutes <= 15) return 4;
  if (durationMinutes >= 45) return 8;
  return 6;
}

function safeJsonPreview(raw: string | null | undefined, maxLen = 600): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return "";
    return parsed
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          return Object.values(obj)
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
            .slice(0, 4)
            .join(" — ");
        }
        return "";
      })
      .filter(Boolean)
      .join("; ")
      .slice(0, maxLen);
  } catch {
    return raw.slice(0, maxLen);
  }
}

/**
 * Load a private snapshot of the authenticated student's latest saved SkillForge resume.
 * This snapshot is NEVER ingested into the shared RAG index.
 */
export async function loadPrivateResumeSnapshot(
  userId: string
): Promise<PrivateResumeSnapshot | null> {
  const resume = await db.resume.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      title: true,
      fullName: true,
      headline: true,
      summary: true,
      skillsJson: true,
      projectsJson: true,
      experienceJson: true,
      educationJson: true,
    },
  });

  if (!resume) return null;

  const sections = [
    resume.fullName ? `Candidate: ${resume.fullName}` : "",
    resume.headline ? `Headline: ${resume.headline}` : "",
    resume.summary ? `Summary: ${resume.summary.slice(0, 400)}` : "",
    safeJsonPreview(resume.skillsJson, 500)
      ? `Skills: ${safeJsonPreview(resume.skillsJson, 500)}`
      : "",
    safeJsonPreview(resume.projectsJson, 700)
      ? `Projects: ${safeJsonPreview(resume.projectsJson, 700)}`
      : "",
    safeJsonPreview(resume.experienceJson, 500)
      ? `Experience: ${safeJsonPreview(resume.experienceJson, 500)}`
      : "",
    safeJsonPreview(resume.educationJson, 300)
      ? `Education: ${safeJsonPreview(resume.educationJson, 300)}`
      : "",
  ].filter(Boolean);

  if (sections.length === 0) return null;

  return {
    source: "saved",
    title: resume.title || "SkillForge Technical Resume",
    candidateName: extractCandidateNameFromText(resume.fullName ?? "") ?? null,
    hasExtractedText: true,
    summaryText: sections.join("\n").slice(0, 3200),
  };
}

const NON_NAME_HEADER_RE =
  /\b(resume|curriculum|vitae|cv|profile|summary|objective|education|experience|skills|projects|certifications|achievements|contact|address|phone|email|mobile|tel|linkedin|github|portfolio|software|engineer|developer|intern|fresher|student|analyst|architect|consultant|b\.?\s?tech|m\.?\s?tech|b\.?\s?e|bca|mca|bsc|msc|university|college|institute)\b/i;

function toTitleCaseName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 2 && part.endsWith(".")) {
        return part.toUpperCase();
      }
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(" ");
}

function isLikelyPersonName(candidate: string): boolean {
  const cleaned = candidate.trim().replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 42) return false;
  if (/[@\d:/\\|_+=*[\]{}()<>]/.test(cleaned)) return false;
  if (/\.(com|in|org|io|net|dev|edu)\b/i.test(cleaned)) return false;
  if (NON_NAME_HEADER_RE.test(cleaned)) return false;

  const words = cleaned.split(" ");
  if (words.length < 1 || words.length > 4) return false;

  for (const word of words) {
    if (!/^[A-Za-z][A-Za-z'.-]{0,19}$/.test(word)) return false;
    if (word.replace(/[^A-Za-z]/g, "").length < 2 && words.length === 1) {
      return false;
    }
  }
  return true;
}

/**
 * Conservatively extract the candidate's name from raw resume text.
 * Returns null when uncertain so IRIS never guesses a name.
 */
export function extractCandidateNameFromText(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8);

  for (const line of lines) {
    const labeledMatch = line.match(
      /^(?:candidate\s+)?name\s*[:\-]\s*(.+)$/i
    );
    if (labeledMatch?.[1]) {
      const val = labeledMatch[1].split(/[|,;]/)[0]?.trim() ?? "";
      if (isLikelyPersonName(val)) {
        return toTitleCaseName(val);
      }
      continue;
    }

    const firstSegment = line.split(/[|•·—–]/)[0]?.trim() ?? "";
    if (isLikelyPersonName(firstSegment)) {
      return toTitleCaseName(firstSegment);
    }
  }

  // Fallback for single-line / space-collapsed PDF text: check leading tokens before email/phone
  const beforeContact = trimmed
    .split(/(?:\s+[|•·]\s+|\S+@\S+|\+?\d[\d\s-]{6,})/)[0]
    ?.trim();
  if (beforeContact && beforeContact.split(/\s+/).length <= 3) {
    if (isLikelyPersonName(beforeContact)) {
      return toTitleCaseName(beforeContact);
    }
  }

  return null;
}

export function getGreetingFirstName(fullName?: string | null): string | null {
  if (!fullName) return null;
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  if (!/^[A-Za-z][A-Za-z'.-]{1,19}$/.test(first)) return null;
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export function buildIrisIntroduction(
  config: InterviewConfig,
  resume: PrivateResumeSnapshot | null
): string {
  const firstName = getGreetingFirstName(resume?.candidateName);
  const greeting = firstName ? `Hi ${firstName}!` : "Hello!";
  const interviewerRole =
    config.interviewType === "hr" ? "AI HR interviewer" : "AI interviewer";

  const hasVerifiedResumeText = Boolean(
    resume &&
      resume.source !== "none" &&
      (resume.hasExtractedText !== undefined
        ? resume.hasExtractedText
        : resume.summaryText.trim().length > 0 &&
          !resume.summaryText.includes("raw file text was not extracted"))
  );

  if (hasVerifiedResumeText) {
    return `${greeting} Welcome to your interview session. How are you doing today? I'm IRIS, your ${interviewerRole}. I've reviewed your resume, and I'll guide you through today's interview based on your skills, projects, and experience. Are you ready to begin?`;
  }

  return `${greeting} Welcome to your interview session. How are you doing today? I'm IRIS, your ${interviewerRole}. I'll guide you through today's ${config.jobRole || "interview"} session with tailored questions and feedback. Are you ready to begin?`;
}

export function buildUploadedResumeSnapshot(
  fileName: string,
  rawText?: string | null
): PrivateResumeSnapshot {
  const cleanText = (rawText ?? "").trim().slice(0, 3500);
  const hasExtractedText = cleanText.length > 0;
  const candidateName = hasExtractedText
    ? extractCandidateNameFromText(cleanText)
    : null;
  return {
    source: "upload",
    title: fileName.trim().slice(0, 120) || "Uploaded Resume",
    candidateName,
    hasExtractedText,
    summaryText: hasExtractedText
      ? `Uploaded Resume (${fileName}):\n${cleanText}`
      : `Candidate attached resume file "${fileName}". Note: raw file text was not extracted on this upload, so ask about their key projects, skills, and role fit.`,
  };
}

function getNormalizedCompanyFilter(company: string | null): string | undefined {
  if (!company) return undefined;
  const trimmed = company.trim();
  if (!trimmed || trimmed.toUpperCase() === "GENERAL") return undefined;
  return trimmed;
}

function toSourceRefs(chunks: RetrievedChunk[]): RagSourceReference[] {
  return chunks.map((chunk, idx) => ({
    index: idx + 1,
    title: chunk.title,
    sourceType: chunk.sourceType,
    company: chunk.company,
    sourceUrl: chunk.sourceUrl,
    sourcePdfName: chunk.sourcePdfName,
    pageNumber: chunk.pageNumber,
    score: chunk.score,
  }));
}

async function fetchInterviewRagContext(
  query: string,
  company: string | null
): Promise<{ contextBlock: string; ragSources: RagSourceReference[]; evidenceAvailable: boolean }> {
  const companyFilter = getNormalizedCompanyFilter(company);
  let chunks: RetrievedChunk[] = [];
  try {
    chunks = await retrieveGroundedContext(query, {
      company: companyFilter,
      topK: 3,
    });
  } catch (error) {
    console.warn("[interviewEngine] RAG retrieval skipped:", error);
  }

  const ragSources = toSourceRefs(chunks);
  if (chunks.length === 0) {
    return {
      contextBlock:
        "RAG KNOWLEDGE STATUS: NO_EVIDENCE. Do not invent company-specific recruitment rounds, salaries, or unverified facts.",
      ragSources: [],
      evidenceAvailable: false,
    };
  }

  const formatted = chunks
    .map((c, idx) => {
      const meta = [c.company, c.pageNumber ? `p.${c.pageNumber}` : null]
        .filter(Boolean)
        .join(", ");
      return `[Source ${idx + 1}] ${c.title}${meta ? ` (${meta})` : ""}\n${c.content.slice(0, 600)}`;
    })
    .join("\n\n");

  return {
    contextBlock: `VERIFIED SKILLFORGE KNOWLEDGE BASE EXCERPTS:\n${formatted}`,
    ragSources,
    evidenceAvailable: true,
  };
}

function getModeGuidance(mode: InterviewMode): string {
  switch (mode) {
    case "resume":
      return "Focus primarily on verifying the candidate's claimed projects, architecture choices, technical decisions, and skills from their private resume.";
    case "company":
      return "Focus on role readiness, verified recruitment topics, problem-solving, and company-relevant fundamentals supported by the provided RAG context.";
    case "technical":
      return "Focus on Data Structures & Algorithms, DBMS/SQL, OS, OOP, networking, and practical engineering reasoning.";
    case "hr":
      return "Focus on behavioral, communication, teamwork, adaptability, conflict resolution, and career motivation using STAR-style prompts.";
    case "mixed":
    default:
      return "Balance the interview across resume/project depth, technical CS fundamentals, role alignment, and behavioral/HR questions.";
  }
}

function buildFallbackQuestion(config: InterviewConfig, questionNumber: number): string {
  const role = config.jobRole || "Software Engineer";
  if (config.interviewType === "hr") {
    return questionNumber === 1
      ? `Tell me about yourself and what motivates you to apply for the ${role} role.`
      : `Describe a challenging situation you faced in a team project and how you handled it.`;
  }
  if (config.interviewType === "resume") {
    return questionNumber === 1
      ? `Walk me through one project you are most proud of on your resume and explain your specific technical contribution.`
      : `What was the hardest technical bug or tradeoff you encountered in that project, and how did you resolve it?`;
  }
  return questionNumber === 1
    ? `Tell me about a technical project or problem you recently worked on for the ${role} role and the stack you used.`
    : `How would you optimize the time and space complexity of a solution you built for that problem?`;
}

/**
 * Generate the first single interview question using the session config,
 * private resume snapshot, and read-only RAG context.
 */
export async function generateOpeningQuestion(
  config: InterviewConfig,
  resume: PrivateResumeSnapshot | null
): Promise<InterviewTurnOutput> {
  const companyLabel = getNormalizedCompanyFilter(config.company) ?? "General Tech Company";
  const ragQuery = `${companyLabel} ${config.jobRole} ${config.interviewType} interview rounds technical HR topics`;
  const rag = await fetchInterviewRagContext(ragQuery, config.company);

  const systemInstruction = [
    "You are a professional, realistic technical and HR interviewer conducting a mock interview for SkillForge.",
    `Interview Mode: ${config.interviewType.toUpperCase()} — ${getModeGuidance(config.interviewType)}`,
    `Target Company: ${companyLabel}`,
    `Target Role: ${config.jobRole}`,
    `Difficulty: ${config.difficulty}`,
    `Progress: Question 1 of ${config.maxQuestions}.`,
    resume
      ? `\nPRIVATE CANDIDATE RESUME (use to personalize questions, do NOT leak verbatim):\n${resume.summaryText}`
      : "\nNo resume attached.",
    `\n${rag.contextBlock}`,
    "\nSTRICT RULES:",
    "- IRIS has already greeted and introduced herself to the candidate. Do NOT repeat a welcome or introduction.",
    "- If a private resume is provided, personalize this first question directly around a specific skill, project, or experience from their resume.",
    "- Ask EXACTLY ONE clear, conversational interview question.",
    "- Do NOT ask multiple questions or list bulleted sub-questions.",
    "- Never invent unverified company salaries, policies, or fake facts.",
    "- Keep the entire response under 90 words.",
  ].join("\n");

  const res = await generateAiText({
    systemInstruction,
    messages: [{ role: "user", text: "Begin the interview with your first question." }],
    temperature: 0.4,
    maxOutputTokens: 220,
  });

  if (!res.ok) {
    return {
      content: buildFallbackQuestion(config, 1),
      ragSources: rag.ragSources,
      evidenceAvailable: rag.evidenceAvailable,
      shouldEnd: false,
    };
  }

  return {
    content: res.text,
    ragSources: rag.ragSources,
    evidenceAvailable: rag.evidenceAvailable,
    shouldEnd: false,
    provider: res.provider,
    model: res.model,
  };
}

/**
 * Generate the next contextual follow-up question (or closing summary on the final turn)
 * using the full conversation history, private resume snapshot, and fresh RAG context.
 */
export async function generateNextInterviewTurn(
  config: InterviewConfig,
  resume: PrivateResumeSnapshot | null,
  history: InterviewTurnMessage[],
  candidateAnswer: string
): Promise<InterviewTurnOutput> {
  const companyLabel = getNormalizedCompanyFilter(config.company) ?? "General Tech Company";
  const nextQuestionNumber =
    history.filter((m) => m.role === "interviewer" && !m.isIntroduction)
      .length + 1;
  const shouldEnd = nextQuestionNumber > config.maxQuestions;

  const ragQuery = `${companyLabel} ${config.jobRole} ${config.interviewType} ${candidateAnswer.slice(0, 220)}`;
  const rag = await fetchInterviewRagContext(ragQuery, config.company);

  const chatMessages = history.slice(-12).map((m) => ({
    role: (m.role === "interviewer" ? "model" : "user") as "user" | "model",
    text: m.content,
  }));
  if (
    chatMessages.length === 0 ||
    chatMessages[chatMessages.length - 1].role !== "user"
  ) {
    chatMessages.push({ role: "user", text: candidateAnswer });
  }

  const systemInstruction = shouldEnd
    ? [
        "You are a realistic interviewer concluding a SkillForge mock interview.",
        `Interview Mode: ${config.interviewType.toUpperCase()} | Company: ${companyLabel} | Role: ${config.jobRole} | Difficulty: ${config.difficulty}`,
        resume ? `\nPRIVATE CANDIDATE RESUME:\n${resume.summaryText}` : "",
        `\n${rag.contextBlock}`,
        "\nSTRICT RULES:",
        "- Thank the candidate for completing the interview.",
        "- Provide a concise, honest summary covering: (1) 2 strengths observed in their actual answers, and (2) 2 concrete areas to improve.",
        "- Do NOT ask any new interview question.",
        "- Base feedback strictly on what the candidate actually wrote. Never invent scores or unverified company facts.",
      ]
        .filter(Boolean)
        .join("\n")
    : [
        "You are a realistic, attentive interviewer conducting a multi-turn SkillForge mock interview.",
        `Interview Mode: ${config.interviewType.toUpperCase()} — ${getModeGuidance(config.interviewType)}`,
        `Target Company: ${companyLabel} | Target Role: ${config.jobRole} | Difficulty: ${config.difficulty}`,
        `Progress: Question ${nextQuestionNumber} of ${config.maxQuestions}.`,
        resume
          ? `\nPRIVATE CANDIDATE RESUME:\n${resume.summaryText}`
          : "",
        `\n${rag.contextBlock}`,
        "\nSTRICT RULES:",
        "- Acknowledge the candidate's latest answer in 1 concise, natural sentence.",
        "- Then ask EXACTLY ONE contextual follow-up or next question directly informed by what they just answered (or the next relevant topic for this mode).",
        "- Do NOT ask multiple questions at once.",
        "- Do NOT repeat a question already asked earlier in the conversation.",
        "- Never invent unverified company salaries, policies, or facts.",
        "- Keep the entire response under 110 words.",
      ]
        .filter(Boolean)
        .join("\n");

  const res = await generateAiText({
    systemInstruction,
    messages: chatMessages,
    temperature: shouldEnd ? 0.3 : 0.45,
    maxOutputTokens: shouldEnd ? 400 : 240,
  });

  if (!res.ok) {
    return {
      content: shouldEnd
        ? "Thank you for completing this mock interview session. We could not reach the AI evaluator to generate a detailed summary right now, but your full transcript has been saved."
        : buildFallbackQuestion(config, nextQuestionNumber),
      ragSources: rag.ragSources,
      evidenceAvailable: rag.evidenceAvailable,
      shouldEnd,
    };
  }

  return {
    content: res.text,
    ragSources: rag.ragSources,
    evidenceAvailable: rag.evidenceAvailable,
    shouldEnd,
    provider: res.provider,
    model: res.model,
  };
}

export interface InterviewCategoryScores {
  technicalAccuracy: number;
  depth: number;
  problemSolving: number;
  communication: number;
  relevance: number;
}

export interface InterviewAnswerReviewItem {
  questionNumber: number;
  status: "Strong" | "Partial" | "Incomplete" | "Needs Improvement";
  feedback: string;
}

export interface InterviewEvaluationReport {
  overallScore: number;
  readinessLevel: "Strong" | "Developing" | "Needs Practice";
  summary: string;
  categories: InterviewCategoryScores;
  categoryReasoning: Record<keyof InterviewCategoryScores, string>;
  strengths: string[];
  weaknesses: string[];
  answerReview: InterviewAnswerReviewItem[];
  recommendations: string[];
  suggestedTopics: string[];
  evaluatedAnswerCount: number;
  provider?: AiProviderName;
  model?: string;
  evaluatedAt: string;
}

export type EvaluateInterviewResult =
  | { ok: true; report: InterviewEvaluationReport }
  | { ok: false; reason: string };

function clampScore(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function toStringArray(value: unknown, maxItems = 5): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, maxItems);
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  const candidate = cleaned
    .slice(start, end + 1)
    // Remove trailing commas before } or ] that smaller models occasionally emit
    .replace(/,\s*([}\]])/g, "$1")
    // Strip unescaped control chars inside strings
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
  try {
    const parsed = JSON.parse(candidate) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function pairActualQa(
  history: InterviewTurnMessage[]
): Array<{ questionNumber: number; question: string; answer: string }> {
  const pairs: Array<{ questionNumber: number; question: string; answer: string }> = [];
  let qNum = 0;

  for (let i = 0; i < history.length; i++) {
    const msg = history[i];
    if (msg.role === "interviewer" && msg.questionNumber) {
      qNum = msg.questionNumber;
      const next = history[i + 1];
      if (next && next.role === "candidate" && next.content.trim().length > 0) {
        pairs.push({
          questionNumber: qNum,
          question: msg.content.trim(),
          answer: next.content.trim(),
        });
      }
    }
  }
  return pairs;
}

/**
 * Evaluate a completed interview session using the candidate's ACTUAL answers,
 * conversation history, and read-only RAG context via Cloudflare AI (with Gemini fallback).
 */
export async function evaluateInterviewSession(
  config: InterviewConfig,
  history: InterviewTurnMessage[]
): Promise<EvaluateInterviewResult> {
  const qaPairs = pairActualQa(history);

  if (qaPairs.length === 0) {
    return {
      ok: true,
      report: {
        overallScore: 0,
        readinessLevel: "Needs Practice",
        summary:
          "No candidate answers were recorded in this session, so no performance score could be computed.",
        categories: {
          technicalAccuracy: 0,
          depth: 0,
          problemSolving: 0,
          communication: 0,
          relevance: 0,
        },
        categoryReasoning: {
          technicalAccuracy: "No answers submitted to evaluate.",
          depth: "No answers submitted to evaluate.",
          problemSolving: "No answers submitted to evaluate.",
          communication: "No answers submitted to evaluate.",
          relevance: "No answers submitted to evaluate.",
        },
        strengths: [],
        weaknesses: ["Complete at least one interview question before requesting an evaluation."],
        answerReview: [],
        recommendations: ["Start a new interview session and answer each question fully."],
        suggestedTopics: ["Interview Fundamentals"],
        evaluatedAnswerCount: 0,
        evaluatedAt: new Date().toISOString(),
      },
    };
  }

  const companyLabel = getNormalizedCompanyFilter(config.company) ?? "General Tech Company";
  const ragQuery = `${companyLabel} ${config.jobRole} ${config.interviewType} ${qaPairs
    .map((p) => p.question.slice(0, 100))
    .join(" ")}`;
  const rag = await fetchInterviewRagContext(ragQuery, config.company);

  const transcript = qaPairs
    .map(
      (p) =>
        `Q${p.questionNumber}: ${p.question}\nCandidate Answer A${p.questionNumber}: ${p.answer}`
    )
    .join("\n\n");

  const systemInstruction = [
    "You are an expert, strict, and fair SkillForge interview evaluator.",
    `Evaluate the candidate's ACTUAL answers for a ${config.interviewType.toUpperCase()} interview (${companyLabel}, Role: ${config.jobRole}, Difficulty: ${config.difficulty}).`,
    "RUBRIC:",
    "- Evaluate EACH question-answer pair independently from 0 to 100. A wrong or off-topic answer on one question must NOT zero out strong, accurate answers on other questions.",
    "- If an answer is technically accurate (for example, O(n) time and O(n) space for Two Sum using a hash map), mark its status as Strong and score it high (75-95).",
    "- Compute overall category scores (0-100) as a fair average across ALL answered questions.",
    "- For HR interviews, evaluate technicalAccuracy based on role/domain accuracy and structured behavioral soundness (STAR method).",
    `\n${rag.contextBlock}`,
    "\nReturn ONLY a single valid JSON object (no markdown, no prose outside JSON, replace placeholders with real integers 0-100) matching this exact schema:",
    JSON.stringify({
      summary: "2-3 sentence honest overall assessment referencing their actual answers.",
      categories: {
        technicalAccuracy: "<integer 0-100>",
        depth: "<integer 0-100>",
        problemSolving: "<integer 0-100>",
        communication: "<integer 0-100>",
        relevance: "<integer 0-100>",
      },
      categoryReasoning: {
        technicalAccuracy: "1 concise sentence citing evidence from their answers.",
        depth: "1 concise sentence.",
        problemSolving: "1 concise sentence.",
        communication: "1 concise sentence.",
        relevance: "1 concise sentence.",
      },
      strengths: ["Strength 1", "Strength 2"],
      weaknesses: ["Weakness or gap 1", "Weakness or gap 2"],
      answerReview: qaPairs.map((p) => ({
        questionNumber: p.questionNumber,
        score: "<integer 0-100>",
        status: "Strong | Partial | Incomplete | Needs Improvement",
        feedback: "1-2 sentences evaluating the actual answer.",
      })),
      recommendations: ["Concrete action 1", "Concrete action 2"],
      suggestedTopics: ["Topic 1", "Topic 2", "Topic 3"],
    }),
  ].join("\n");

  let res = await generateAiText({
    systemInstruction,
    messages: [{ role: "user", text: `Actual Interview Q&A Transcript:\n\n${transcript}` }],
    temperature: 0.1,
    maxOutputTokens: 1400,
    timeoutMs: 30_000,
  });

  if (!res.ok) {
    return { ok: false, reason: res.reason };
  }

  let parsed = extractJsonObject(res.text);
  if (!parsed) {
    res = await generateAiText({
      systemInstruction:
        "Convert the evaluation into strict valid RFC 8259 JSON ONLY. No markdown, no comments, no trailing commas. " +
        systemInstruction,
      messages: [{ role: "user", text: `Actual Interview Q&A Transcript:\n\n${transcript}` }],
      temperature: 0,
      maxOutputTokens: 1400,
      timeoutMs: 30_000,
    });
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }
    parsed = extractJsonObject(res.text);
  }

  if (!parsed) {
    return { ok: false, reason: "EVALUATION_INVALID_JSON" };
  }

  const rawCats =
    parsed.categories && typeof parsed.categories === "object"
      ? (parsed.categories as Record<string, unknown>)
      : parsed.scores && typeof parsed.scores === "object"
        ? (parsed.scores as Record<string, unknown>)
        : {};
  const rawReasons =
    parsed.categoryReasoning && typeof parsed.categoryReasoning === "object"
      ? (parsed.categoryReasoning as Record<string, unknown>)
      : {};

  const validStatuses = new Set<InterviewAnswerReviewItem["status"]>([
    "Strong",
    "Partial",
    "Incomplete",
    "Needs Improvement",
  ]);

  const rawReview = Array.isArray(parsed.answerReview) ? parsed.answerReview : [];
  const perQuestionScores: number[] = [];
  const answerReview: InterviewAnswerReviewItem[] = rawReview
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const statusCandidate = typeof item.status === "string" ? item.status.trim() : "Partial";
      const status = validStatuses.has(statusCandidate as InterviewAnswerReviewItem["status"])
        ? (statusCandidate as InterviewAnswerReviewItem["status"])
        : "Partial";
      const qScore =
        typeof item.score === "number" || typeof item.score === "string"
          ? clampScore(item.score)
          : status === "Strong"
            ? 82
            : status === "Partial"
              ? 55
              : status === "Incomplete"
                ? 25
                : 20;
      perQuestionScores.push(qScore);
      return {
        questionNumber:
          typeof item.questionNumber === "number"
            ? item.questionNumber
            : qaPairs[idx]?.questionNumber ?? idx + 1,
        status,
        feedback:
          typeof item.feedback === "string" && item.feedback.trim().length > 0
            ? item.feedback.trim()
            : "Evaluated based on submitted response.",
      };
    });

  const categories: InterviewCategoryScores = {
    technicalAccuracy: clampScore(rawCats.technicalAccuracy ?? rawCats.technical_accuracy),
    depth: clampScore(rawCats.depth),
    problemSolving: clampScore(rawCats.problemSolving ?? rawCats.problem_solving),
    communication: clampScore(rawCats.communication),
    relevance: clampScore(rawCats.relevance),
  };

  // In HR interviews, prevent "N/A -> 0" on technicalAccuracy from dragging down strong behavioral scores
  if (
    config.interviewType === "hr" &&
    categories.technicalAccuracy === 0 &&
    (categories.communication > 0 || categories.relevance > 0)
  ) {
    categories.technicalAccuracy = Math.round((categories.relevance + categories.depth) / 2);
  }

  // Prevent bogus all-zero collapse when per-question evaluation clearly recorded non-zero performance
  const categorySum =
    categories.technicalAccuracy +
    categories.depth +
    categories.problemSolving +
    categories.communication +
    categories.relevance;
  if (categorySum === 0 && perQuestionScores.length > 0) {
    const avgFromReview = Math.round(
      perQuestionScores.reduce((acc, s) => acc + s, 0) / perQuestionScores.length
    );
    if (avgFromReview > 0) {
      categories.technicalAccuracy = avgFromReview;
      categories.depth = avgFromReview;
      categories.problemSolving = avgFromReview;
      categories.communication = avgFromReview;
      categories.relevance = avgFromReview;
    }
  }

  const overallScore = Math.round(
    (categories.technicalAccuracy +
      categories.depth +
      categories.problemSolving +
      categories.communication +
      categories.relevance) /
      5
  );

  const readinessLevel: InterviewEvaluationReport["readinessLevel"] =
    overallScore >= 75
      ? "Strong"
      : overallScore >= 50
        ? "Developing"
        : "Needs Practice";

  return {
    ok: true,
    report: {
      overallScore,
      readinessLevel,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : "Evaluation generated from your completed interview responses.",
      categories,
      categoryReasoning: {
        technicalAccuracy: String(rawReasons.technicalAccuracy ?? "Evaluated from actual answers."),
        depth: String(rawReasons.depth ?? "Evaluated from actual answers."),
        problemSolving: String(rawReasons.problemSolving ?? "Evaluated from actual answers."),
        communication: String(rawReasons.communication ?? "Evaluated from actual answers."),
        relevance: String(rawReasons.relevance ?? "Evaluated from actual answers."),
      },
      strengths: toStringArray(parsed.strengths, 5),
      weaknesses: toStringArray(parsed.weaknesses, 5),
      answerReview,
      recommendations: toStringArray(parsed.recommendations, 5),
      suggestedTopics: toStringArray(parsed.suggestedTopics, 6),
      evaluatedAnswerCount: qaPairs.length,
      provider: res.provider,
      model: res.model,
      evaluatedAt: new Date().toISOString(),
    },
  };
}
