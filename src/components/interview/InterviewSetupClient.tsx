"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useInterviewVoice } from "@/lib/ai/useInterviewVoice";
import InterviewAvatar from "@/components/interview/InterviewAvatar";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  History,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  UserCheck,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";

export type InterviewTypeKey =
  | "resume"
  | "company"
  | "technical"
  | "hr"
  | "mixed";

export type InterviewDifficulty = "Beginner" | "Intermediate" | "Advanced";
export type InterviewDurationMinutes = 15 | 30 | 45;

export interface InterviewCompanyOption {
  key: string;
  officialName: string;
  companyType: string;
  fresherRoles: string[];
  recruitmentRoundCount: number;
}

interface ExistingResumeSummary {
  title: string;
  fullName: string;
  headline: string;
  updatedAt?: string;
}

interface RagSourceRef {
  index: number;
  title: string;
  company: string | null;
  pageNumber: number | null;
}

interface InterviewMessage {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  createdAt: string;
  questionNumber?: number;
  isIntroduction?: boolean;
  ragSources?: RagSourceRef[];
}

interface InterviewEvaluationReport {
  overallScore: number;
  readinessLevel: "Strong" | "Developing" | "Needs Practice";
  summary: string;
  categories: {
    technicalAccuracy: number;
    depth: number;
    problemSolving: number;
    communication: number;
    relevance: number;
  };
  categoryReasoning: {
    technicalAccuracy: string;
    depth: string;
    problemSolving: string;
    communication: string;
    relevance: string;
  };
  strengths: string[];
  weaknesses: string[];
  answerReview: Array<{
    questionNumber: number;
    status: "Strong" | "Partial" | "Incomplete" | "Needs Improvement";
    feedback: string;
  }>;
  recommendations: string[];
  suggestedTopics: string[];
  evaluatedAnswerCount: number;
  provider?: string;
  model?: string;
  evaluatedAt: string;
}

interface PersistedInterviewSession {
  id: string;
  interviewType: string;
  company: string | null;
  jobRole: string;
  difficulty: string;
  durationMinutes: number;
  status: "ACTIVE" | "COMPLETED" | string;
  resumeTitle: string | null;
  resumeSource: string;
  candidateName?: string | null;
  messages: InterviewMessage[];
  evaluation?: InterviewEvaluationReport | null;
  questionCount: number;
  maxQuestions: number;
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
}

interface InterviewTypeMeta {
  key: InterviewTypeKey;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  focusTags: string[];
}

const INTERVIEW_TYPES: InterviewTypeMeta[] = [
  {
    key: "resume",
    title: "Resume-based Interview",
    subtitle: "Deep-dive into your projects & claimed skills",
    description:
      "Evaluates the technologies, internships, and projects listed on your SkillForge or uploaded resume.",
    icon: FileText,
    focusTags: ["Projects", "Claimed Skills", "Tradeoffs"],
  },
  {
    key: "company",
    title: "Company-based Interview",
    subtitle: "Aligned to company recruitment rounds",
    description:
      "Tailored to the selected company's hiring process, fresher roles, and verified interview patterns.",
    icon: Building2,
    focusTags: ["Hiring Pattern", "Role Fit", "Company Basics"],
  },
  {
    key: "technical",
    title: "Technical Interview",
    subtitle: "DSA, core CS & system fundamentals",
    description:
      "Focuses on data structures, algorithms, DBMS, OS, OOP, SQL, and practical problem-solving.",
    icon: Code2,
    focusTags: ["DSA", "DBMS / SQL", "Core CS"],
  },
  {
    key: "hr",
    title: "HR Interview",
    subtitle: "Behavioral, culture fit & communication",
    description:
      "Covers STAR-format behavioral questions, strengths, relocation, teamwork, and career goals.",
    icon: UserCheck,
    focusTags: ["Behavioral", "Communication", "STAR Method"],
  },
  {
    key: "mixed",
    title: "Mixed Interview",
    subtitle: "Full mock panel simulation",
    description:
      "Combines resume verification, technical fundamentals, company-specific focus, and HR closing rounds.",
    icon: Layers,
    focusTags: ["End-to-End", "Technical + HR", "Realistic Flow"],
  },
];

const DEFAULT_ROLE_SUGGESTIONS = [
  "Software Engineer / SDE",
  "Associate Software Engineer",
  "Systems Engineer",
  "Full-Stack Developer",
  "Data Analyst / Engineer",
  "QA / Test Engineer",
];

const DIFFICULTIES: Array<{ value: InterviewDifficulty; desc: string }> = [
  { value: "Beginner", desc: "Foundational concepts & guided follow-ups" },
  { value: "Intermediate", desc: "Standard campus placement difficulty" },
  { value: "Advanced", desc: "Deep technical probing & tradeoff questions" },
];

const DURATIONS: Array<{
  value: InterviewDurationMinutes;
  label: string;
  desc: string;
}> = [
  { value: 15, label: "15 min", desc: "4 questions · quick warm-up" },
  { value: 30, label: "30 min", desc: "6 questions · standard round" },
  { value: 45, label: "45 min", desc: "8 questions · full panel" },
];

interface InterviewSetupClientProps {
  companies: InterviewCompanyOption[];
}

export default function InterviewSetupClient({
  companies,
}: InterviewSetupClientProps) {
  const { data: session, status: authStatus } = useSession();
  const isSignedIn = !!session?.user;

  const [selectedType, setSelectedType] = useState<InterviewTypeKey>("mixed");
  const [selectedCompanyKey, setSelectedCompanyKey] = useState<string>("TCS");
  const [jobRole, setJobRole] = useState<string>("Software Engineer / SDE");
  const [difficulty, setDifficulty] =
    useState<InterviewDifficulty>("Intermediate");
  const [duration, setDuration] = useState<InterviewDurationMinutes>(30);

  const [existingResume, setExistingResume] =
    useState<ExistingResumeSummary | null>(null);
  const [loadingResume, setLoadingResume] = useState(false);
  const [resumeSource, setResumeSource] = useState<
    "saved" | "upload" | "none"
  >("none");
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    sizeKb: number;
    text: string;
  } | null>(null);

  const [recentSessions, setRecentSessions] = useState<
    PersistedInterviewSession[]
  >([]);
  const [activeSession, setActiveSession] =
    useState<PersistedInterviewSession | null>(null);
  const [answerInput, setAnswerInput] = useState("");
  const [starting, setStarting] = useState(false);
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [completedIntroSessions, setCompletedIntroSessions] = useState<
    Record<string, boolean>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const inFlightAnswerRef = useRef(false);
  const lastAutoSpokenMsgRef = useRef<string | null>(null);

  const refreshRecentSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/interview");
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload?.sessions)) {
        setRecentSessions(payload.sessions);
      }
    } catch {}
  }, []);

  const submitAnswerText = useCallback(
    async (rawAnswer: string) => {
      if (!activeSession || activeSession.status === "COMPLETED") return;
      const trimmed = rawAnswer.trim();
      if (!trimmed) {
        setError("Please write or speak your answer before submitting.");
        return;
      }
      if (inFlightAnswerRef.current) return;

      inFlightAnswerRef.current = true;
      setError(null);
      setSubmitting(true);
      try {
        const res = await fetch("/api/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "answer",
            sessionId: activeSession.id,
            answer: trimmed,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success || !data?.session) {
          setError(data?.error || "Failed to process your answer.");
          return;
        }

        setActiveSession(data.session);
        setAnswerInput("");
        refreshRecentSessions();
      } catch {
        setError("Network error while submitting your answer. Please try again.");
      } finally {
        inFlightAnswerRef.current = false;
        setSubmitting(false);
      }
    },
    [activeSession, refreshRecentSessions]
  );

  const voice = useInterviewVoice({
    onSubmitAnswer: submitAnswerText,
  });

  const introMessage = useMemo(
    () => activeSession?.messages.find((m) => m.isIntroduction) ?? null,
    [activeSession]
  );

  const isIntroPending = useMemo(() => {
    if (!activeSession || activeSession.status !== "ACTIVE" || !introMessage) {
      return false;
    }
    const hasCandidateReply = activeSession.messages.some(
      (m) => m.role === "candidate"
    );
    if (hasCandidateReply) return false;
    return !completedIntroSessions[activeSession.id];
  }, [activeSession, introMessage, completedIntroSessions]);

  const visibleMessages = useMemo(() => {
    if (!activeSession) return [];
    if (isIntroPending && introMessage) {
      return [introMessage];
    }
    return activeSession.messages;
  }, [activeSession, isIntroPending, introMessage]);

  const markIntroCompleted = useCallback((sessionId: string) => {
    setCompletedIntroSessions((prev) =>
      prev[sessionId] ? prev : { ...prev, [sessionId]: true }
    );
  }, []);

  useEffect(() => {
    if (!activeSession || activeSession.status === "COMPLETED") return;
    if (voice.isMuted) return;
    const lastInterviewer = [...visibleMessages]
      .reverse()
      .find((m) => m.role === "interviewer");
    if (!lastInterviewer) return;
    if (lastAutoSpokenMsgRef.current === lastInterviewer.id) return;
    lastAutoSpokenMsgRef.current = lastInterviewer.id;
    voice.speakMessage(lastInterviewer.id, lastInterviewer.content, {
      onEnd:
        lastInterviewer.isIntroduction && isIntroPending
          ? () => markIntroCompleted(activeSession.id)
          : undefined,
    });
  }, [
    activeSession,
    visibleMessages,
    isIntroPending,
    markIntroCompleted,
    voice,
  ]);

  useEffect(() => {
    if (!activeSession || !isIntroPending) return;
    if (!voice.isMuted && voice.ttsSupported) return;
    const timer = window.setTimeout(() => {
      markIntroCompleted(activeSession.id);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    activeSession,
    isIntroPending,
    voice.isMuted,
    voice.ttsSupported,
    markIntroCompleted,
  ]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.key === selectedCompanyKey) ?? null,
    [companies, selectedCompanyKey]
  );

  const roleSuggestions = useMemo(() => {
    if (selectedCompany && selectedCompany.fresherRoles.length > 0) {
      return selectedCompany.fresherRoles.slice(0, 5);
    }
    return DEFAULT_ROLE_SUGGESTIONS;
  }, [selectedCompany]);

  const selectedTypeMeta = useMemo(
    () =>
      INTERVIEW_TYPES.find((t) => t.key === selectedType) ?? INTERVIEW_TYPES[0],
    [selectedType]
  );

  useEffect(() => {
    if (authStatus !== "authenticated") {
      return;
    }

    let cancelled = false;
    fetch("/api/resume")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled) return;
        const data = payload?.data;
        if (data && (data.title || data.fullName)) {
          setExistingResume({
            title: data.title || "SkillForge Technical Resume",
            fullName: data.fullName || "",
            headline: data.headline || "",
            updatedAt: data.updatedAt,
          });
          setResumeSource("saved");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingResume(false);
      });

    fetch("/api/interview")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled) return;
        if (Array.isArray(payload?.sessions)) {
          setRecentSessions(payload.sessions);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  useEffect(() => {
    if (activeSession) {
      transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeSession]);

  const extractPdfResumeText = async (file: File): Promise<string> => {
    try {
      const pdfjs = await import("pdfjs-dist");
      if (pdfjs.GlobalWorkerOptions) {
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      }
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      const maxPages = Math.min(pdfDoc.numPages, 3);
      const pageTexts: string[] = [];

      for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        let lineBuf = "";
        for (const item of textContent.items) {
          if (!("str" in item)) continue;
          const str = item.str;
          lineBuf += str;
          if ("hasEOL" in item && item.hasEOL) {
            lineBuf += "\n";
          } else if (str && !str.endsWith(" ")) {
            lineBuf += " ";
          }
        }
        if (lineBuf.trim()) {
          pageTexts.push(lineBuf.trim());
        }
      }

      return pageTexts.join("\n").slice(0, 3500);
    } catch {
      return "";
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExt = [".pdf", ".doc", ".docx", ".txt"];
    const lowerName = file.name.toLowerCase();
    if (!allowedExt.some((ext) => lowerName.endsWith(ext))) {
      setError("Please select a PDF, DOC, DOCX, or TXT resume file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Resume file must be 5 MB or smaller.");
      return;
    }

    setError(null);
    setAnalyzingResume(true);
    let extractedText = "";
    try {
      if (lowerName.endsWith(".txt") || file.type === "text/plain") {
        extractedText = (await file.text()).slice(0, 3500);
      } else if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
        extractedText = await extractPdfResumeText(file);
      }
    } catch {
      extractedText = "";
    } finally {
      setAnalyzingResume(false);
    }

    setUploadedFile({
      name: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      text: extractedText,
    });
    setResumeSource("upload");
  };

  const handleStartInterview = async () => {
    if (!isSignedIn) {
      setError("Please sign in to start a persistent AI Interview session.");
      return;
    }
    if (!jobRole.trim()) {
      setError("Please enter or select a target job role.");
      return;
    }
    if (selectedType === "resume" && resumeSource === "none") {
      setError(
        "Select your saved SkillForge resume or upload a resume file for a Resume-based Interview."
      );
      return;
    }

    setError(null);
    setStarting(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          interviewType: selectedType,
          company: selectedCompanyKey,
          jobRole: jobRole.trim(),
          difficulty,
          durationMinutes: duration,
          resumeSource,
          resumeFileName: uploadedFile?.name ?? undefined,
          resumeText: uploadedFile?.text ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.session) {
        setError(data?.error || "Could not start the interview session.");
        return;
      }

      setActiveSession(data.session);
      setAnswerInput("");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      refreshRecentSessions();
    } catch {
      setError("Network error while starting the interview. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    voice.stopSpeaking();
    await submitAnswerText(answerInput);
  };

  const handleEndInterview = async () => {
    if (!activeSession || activeSession.status === "COMPLETED") return;
    setEnding(true);
    setError(null);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "end",
          sessionId: activeSession.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.session) {
        setActiveSession(data.session);
        refreshRecentSessions();
      }
    } catch {
      setError("Could not end session. Please try again.");
    } finally {
      setEnding(false);
    }
  };

  const handleEvaluateInterview = async (force = false) => {
    if (!activeSession) return;
    setEvaluating(true);
    setError(null);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate",
          sessionId: activeSession.id,
          force,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.session) {
        setError(data?.error || "Could not generate evaluation report.");
        return;
      }
      setActiveSession(data.session);
      refreshRecentSessions();
    } catch {
      setError("Network error while generating evaluation report.");
    } finally {
      setEvaluating(false);
    }
  };

  // Live Text-Based Interview Room (Voice & Avatar slots reserved for next phase)
  if (activeSession) {
    const isCompleted = activeSession.status === "COMPLETED";
    const typeLabel =
      INTERVIEW_TYPES.find((t) => t.key === activeSession.interviewType)
        ?.title ?? activeSession.interviewType;

    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              voice.resetVoice();
              lastAutoSpokenMsgRef.current = null;
              setActiveSession(null);
              setError(null);
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-text-dim transition-colors hover:text-text-main cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Interview Setup
          </button>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider ${
                isCompleted
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                  : "border-primary/40 bg-primary/10 text-primary"
              }`}
            >
              {isCompleted ? "Completed" : "Live Text Session"}
            </span>
            {!isCompleted && (
              <button
                type="button"
                disabled={ending}
                onClick={handleEndInterview}
                className="inline-flex items-center gap-1.5 rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
              >
                <Square className="h-3 w-3" />
                {ending ? "Ending..." : "End Session"}
              </button>
            )}
          </div>
        </div>

        {/* Session summary strip */}
        <div className="mb-6 grid gap-3 rounded-sm border border-border-sharp bg-bg-elevated p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
              Mode
            </p>
            <p className="mt-0.5 text-sm font-semibold text-text-main">
              {typeLabel}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
              Company
            </p>
            <p className="mt-0.5 text-sm font-semibold text-text-main">
              {activeSession.company || "General / Any"}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
              Role
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-text-main">
              {activeSession.jobRole}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
              Progress
            </p>
            <p className="mt-0.5 text-sm font-semibold text-primary">
              Question {activeSession.questionCount} of{" "}
              {activeSession.maxQuestions}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
              Private Resume
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-text-main">
              {activeSession.resumeTitle || "None attached"}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Live AI Interviewer Avatar & Voice Stage */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <InterviewAvatar
              state={
                isCompleted
                  ? "completed"
                  : submitting
                    ? "processing"
                    : voice.voiceState
              }
              speakingText={
                [...activeSession.messages]
                  .reverse()
                  .find((m) => m.role === "interviewer")?.content ?? ""
              }
              speechBoundary={voice.speechBoundary}
              companyLabel={activeSession.company || undefined}
            />

            {/* Interactive Voice Controls Panel */}
            <div className="rounded-sm border border-border-sharp bg-bg-elevated p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      voice.voiceState === "listening"
                        ? "animate-pulse bg-red-400"
                        : voice.voiceState === "processing" || submitting
                          ? "animate-pulse bg-amber-400"
                          : voice.voiceState === "speaking"
                            ? "animate-pulse bg-primary"
                            : voice.voiceState === "error"
                              ? "bg-red-500"
                              : "bg-emerald-400"
                    }`}
                  />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-main">
                    {voice.voiceState === "listening"
                      ? "Listening..."
                      : voice.voiceState === "processing" || submitting
                        ? "Processing..."
                        : voice.voiceState === "speaking"
                          ? "Interviewer Speaking..."
                          : voice.voiceState === "error"
                            ? "Voice Issue"
                            : "Voice Ready"}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-text-sub">
                  {activeSession.difficulty} · {activeSession.durationMinutes}m
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isCompleted &&
                  (voice.voiceState === "listening" ? (
                    <>
                      <button
                        type="button"
                        onClick={voice.stopAndSubmit}
                        className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-1.5 text-xs font-bold text-bg-base hover:opacity-90 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Stop &amp; Submit
                      </button>
                      <button
                        type="button"
                        onClick={voice.cancelListening}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1.5 text-xs font-semibold text-text-dim hover:text-text-main cursor-pointer"
                      >
                        <MicOff className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting || isIntroPending || !voice.sttSupported}
                      onClick={voice.startListening}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-primary/50 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      {voice.voiceState === "speaking"
                        ? "Interrupt & Answer"
                        : "Speak Answer"}
                    </button>
                  ))}

                {voice.voiceState === "speaking" && (
                  <button
                    type="button"
                    onClick={() => {
                      voice.stopSpeaking();
                      if (isIntroPending && activeSession) {
                        markIntroCompleted(activeSession.id);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1.5 text-xs font-semibold text-text-main hover:border-primary/50 cursor-pointer"
                  >
                    <Square className="h-3 w-3" />
                    Stop Speech
                  </button>
                )}

                <button
                  type="button"
                  disabled={!voice.ttsSupported}
                  onClick={voice.toggleMute}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1.5 text-xs font-semibold text-text-dim hover:text-text-main disabled:opacity-50 cursor-pointer"
                >
                  {voice.isMuted ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-red-400" />
                      Unmute
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-primary" />
                      Mute
                    </>
                  )}
                </button>

                {voice.voiceState === "error" && voice.sttSupported && !isCompleted && (
                  <button
                    type="button"
                    onClick={voice.retryListening}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Voice
                  </button>
                )}
              </div>

              {!voice.sttSupported && (
                <p className="text-[11px] text-amber-300">
                  Browser speech recognition is unavailable in this browser. You
                  can still use the text interview panel on the right.
                </p>
              )}

              {voice.errorMessage && (
                <p className="rounded-sm border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300">
                  {voice.errorMessage}
                </p>
              )}

              {voice.liveTranscript && (
                <div className="rounded-sm border border-primary/30 bg-bg-base px-3 py-2 text-xs text-text-main">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
                    Captured Speech:{" "}
                  </span>
                  {voice.liveTranscript}
                </div>
              )}
            </div>

            <div className="rounded-sm border border-border-sharp bg-bg-elevated/70 p-4 text-xs text-text-dim">
              <p className="font-semibold text-text-main">Privacy Notice</p>
              <p className="mt-1 leading-relaxed">
                Your resume snapshot and interview transcript are stored
                privately for your account only and are never added to the
                shared SkillForge RAG index.
              </p>
            </div>
          </div>

          {/* Right: Live Conversational Interview Panel */}
          <div className="flex flex-col rounded-sm border border-border-sharp bg-bg-elevated lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border-sharp px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" />
                <h3 className="font-sans text-sm font-bold text-text-main">
                  Interview Conversation
                </h3>
              </div>
              <span className="font-mono text-[11px] text-text-sub">
                Cloudflare AI · RAG Grounded
              </span>
            </div>

            {/* Transcript */}
            <div className="max-h-[460px] flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {visibleMessages.map((msg) => {
                const isInterviewer = msg.role === "interviewer";
                const isCurrentlySpeaking =
                  isInterviewer && voice.activeSpeakingMessageId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isInterviewer ? "items-start" : "items-end"
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-sm border px-4 py-3 text-sm leading-relaxed transition-colors ${
                        isCurrentlySpeaking
                          ? "border-primary/70 bg-bg-base text-text-main shadow-[0_0_16px_rgba(255,107,0,0.12)]"
                          : isInterviewer
                            ? "border-border-sharp bg-bg-base text-text-main"
                            : "border-primary/40 bg-primary/10 text-text-main"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-text-sub">
                        <span className={isInterviewer ? "text-primary" : ""}>
                          {isInterviewer
                            ? msg.isIntroduction
                              ? "IRIS · Introduction"
                              : msg.questionNumber
                                ? `IRIS · Q${msg.questionNumber}`
                                : "IRIS · Closing Summary"
                            : "You"}
                        </span>
                        {isInterviewer && voice.ttsSupported && (
                          <span className="flex items-center gap-1.5">
                            {isCurrentlySpeaking ? (
                              <span className="inline-flex items-center gap-1 text-primary">
                                <Volume2 className="h-3 w-3 animate-pulse" />
                                Speaking
                              </span>
                            ) : !voice.isMuted ? (
                              <button
                                type="button"
                                onClick={() =>
                                  voice.speakMessage(msg.id, msg.content, {
                                    force: true,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-text-sub hover:text-primary cursor-pointer"
                                title="Replay question audio"
                              >
                                <Volume2 className="h-3 w-3" />
                                Replay
                              </button>
                            ) : null}
                          </span>
                        )}
                      </div>
                      <div className="whitespace-pre-wrap">{msg.content}</div>

                      {isInterviewer &&
                        msg.ragSources &&
                        msg.ragSources.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border-sharp pt-2">
                            {msg.ragSources.map((src) => (
                              <span
                                key={`${msg.id}-src-${src.index}`}
                                className="rounded-sm border border-border-sharp bg-bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-sub"
                              >
                                Source {src.index}: {src.title.slice(0, 38)}
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {isIntroPending && activeSession && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs text-text-dim">
                  <span className="flex items-center gap-2">
                    <Volume2 className="h-3.5 w-3.5 animate-pulse text-primary" />
                    IRIS is introducing the session. Question 1 will begin once
                    the introduction finishes...
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      voice.stopSpeaking();
                      markIntroCompleted(activeSession.id);
                    }}
                    className="rounded-sm border border-primary/50 bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/25 cursor-pointer"
                  >
                    Continue to Q1
                  </button>
                </div>
              )}

              {submitting && (
                <div className="flex items-center gap-2 text-xs text-text-dim">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span>
                    Evaluating your answer and preparing the next question...
                  </span>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Answer input area */}
            <div className="border-t border-border-sharp p-4">
              {error && (
                <div className="mb-3 rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {error}
                </div>
              )}

              {isCompleted ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
                  <span>
                    This interview session is completed and saved to your
                    history.
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={evaluating}
                      onClick={() => handleEvaluateInterview(Boolean(activeSession.evaluation))}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-primary/50 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/25 disabled:opacity-50 cursor-pointer"
                    >
                      {evaluating && <Loader2 className="h-3 w-3 animate-spin" />}
                      {activeSession.evaluation ? "Regenerate Report" : "Generate Evaluation Report"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSession(null);
                        setError(null);
                      }}
                      className="rounded-sm bg-primary px-3 py-1.5 text-xs font-bold text-bg-base hover:opacity-90 cursor-pointer"
                    >
                      Start New Interview
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <textarea
                    rows={3}
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmitAnswer();
                      }
                    }}
                    placeholder={
                      isIntroPending
                        ? "IRIS is introducing the session... Question 1 will appear shortly."
                        : "Type your answer clearly (Enter to send, Shift+Enter for new line)..."
                    }
                    disabled={submitting || isIntroPending}
                    className="w-full resize-none rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-sub/60 focus:border-primary focus:outline-none disabled:opacity-60"
                  />
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-text-sub">
                      {answerInput.length}/4000 chars
                    </span>
                    <button
                      type="button"
                      disabled={submitting || isIntroPending || !answerInput.trim()}
                      onClick={handleSubmitAnswer}
                      className="inline-flex items-center gap-2 rounded-sm bg-primary px-4 py-2 text-xs font-bold text-bg-base transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Submit Answer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Structured Evaluation Report */}
        {activeSession.evaluation && (
          <section className="mt-8 rounded-sm border border-border-sharp bg-bg-elevated p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-sharp pb-5">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  Interview Evaluation Report
                </p>
                <h2 className="mt-1 font-sans text-2xl font-bold text-text-main">
                  {activeSession.evaluation.readinessLevel} Performance
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-text-dim leading-relaxed">
                  {activeSession.evaluation.summary}
                </p>
              </div>
              <div className="flex flex-col items-end rounded-sm border border-primary/40 bg-primary/10 px-5 py-3">
                <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
                  Overall Score
                </span>
                <span className="font-sans text-3xl font-extrabold text-primary">
                  {activeSession.evaluation.overallScore}
                  <span className="text-base font-medium text-text-sub">/100</span>
                </span>
                <span className="mt-0.5 font-mono text-[10px] text-text-sub">
                  {activeSession.evaluation.evaluatedAnswerCount} answer(s) evaluated
                </span>
              </div>
            </div>

            {/* Category Scores */}
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["technicalAccuracy", "Technical Accuracy"],
                  ["depth", "Technical Depth"],
                  ["problemSolving", "Problem Solving"],
                  ["communication", "Communication"],
                  ["relevance", "Relevance"],
                ] as const
              ).map(([key, label]) => {
                const score = activeSession.evaluation?.categories[key] ?? 0;
                const reasoning = activeSession.evaluation?.categoryReasoning[key] ?? "";
                return (
                  <div
                    key={key}
                    className="rounded-sm border border-border-sharp bg-bg-base p-4"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-text-main">{label}</span>
                      <span className="font-mono text-primary">{score}/100</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-bg-elevated">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.max(2, score)}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-text-dim">
                      {reasoning}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Strengths & Weaknesses */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-sm border border-emerald-500/30 bg-emerald-500/5 p-5">
                <h3 className="font-sans text-sm font-bold text-emerald-400">
                  Key Strengths
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-text-main">
                  {activeSession.evaluation.strengths.length > 0 ? (
                    activeSession.evaluation.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-text-dim">No specific strengths identified yet.</li>
                  )}
                </ul>
              </div>
              <div className="rounded-sm border border-amber-500/30 bg-amber-500/5 p-5">
                <h3 className="font-sans text-sm font-bold text-amber-400">
                  Areas to Improve
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-text-main">
                  {activeSession.evaluation.weaknesses.length > 0 ? (
                    activeSession.evaluation.weaknesses.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{item}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-text-dim">No major weaknesses flagged.</li>
                  )}
                </ul>
              </div>
            </div>

            {/* Per-Answer Review */}
            {activeSession.evaluation.answerReview.length > 0 && (
              <div className="mt-6">
                <h3 className="font-sans text-sm font-bold text-text-main">
                  Question-by-Question Review
                </h3>
                <div className="mt-3 space-y-2.5">
                  {activeSession.evaluation.answerReview.map((rev, idx) => (
                    <div
                      key={`${rev.questionNumber}-${idx}`}
                      className="flex flex-col gap-1.5 rounded-sm border border-border-sharp bg-bg-base p-3.5 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="text-xs text-text-dim">
                        <span className="font-mono font-semibold text-primary">
                          Q{rev.questionNumber}:
                        </span>{" "}
                        {rev.feedback}
                      </div>
                      <span
                        className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase ${
                          rev.status === "Strong"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                            : rev.status === "Partial"
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                              : "border-red-500/40 bg-red-500/10 text-red-400"
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations & Suggested Topics */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-sm border border-border-sharp bg-bg-base p-5">
                <h3 className="font-sans text-sm font-bold text-text-main">
                  Personalized Recommendations
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-text-dim">
                  {activeSession.evaluation.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-primary">{idx + 1}.</span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-sm border border-border-sharp bg-bg-base p-5">
                <h3 className="font-sans text-sm font-bold text-text-main">
                  Suggested Practice Topics
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeSession.evaluation.suggestedTopics.map((topic, idx) => (
                    <span
                      key={idx}
                      className="rounded-sm border border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-[11px] text-primary"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-xs">
                  <Link href="/placement" className="font-semibold text-primary hover:underline">
                    Practice Placement Bank &rarr;
                  </Link>
                  <Link href="/dsa" className="font-semibold text-primary hover:underline">
                    Practice DSA Sandbox &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero section */}
      <div className="mb-10 rounded-sm border border-border-sharp bg-bg-elevated p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Video className="h-3.5 w-3.5" />
            AI Interview Studio
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-text-sub">
            Text, Voice &amp; Avatar Live
          </span>
        </div>

        <h1 className="mt-4 font-sans text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
          Prepare for Realistic{" "}
          <span className="text-primary">AI Interviews</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-dim sm:text-base">
          Configure company-specific, resume-based, technical, HR, or mixed mock
          interviews powered by Cloudflare Workers AI and grounded in
          SkillForge&apos;s verified placement knowledge base. Every question
          adapts to your previous answers.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2.5 rounded-sm border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs text-text-main">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <span>Conversational AI Engine (Live)</span>
          </div>
          <div className="flex items-center gap-2.5 rounded-sm border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs text-text-main">
            <Mic className="h-4 w-4 shrink-0 text-primary" />
            <span>Real-Time Voice Mode (Live)</span>
          </div>
          <div className="flex items-center gap-2.5 rounded-sm border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs text-text-main">
            <Video className="h-4 w-4 shrink-0 text-primary" />
            <span>AI Interviewer Avatar (Live)</span>
          </div>
        </div>
      </div>

      {/* Step 1: Interview Type Selection */}
      <section className="mb-10">
        <div className="mb-4">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            Step 1
          </p>
          <h2 className="mt-1 font-sans text-xl font-bold text-text-main">
            Choose Interview Mode
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INTERVIEW_TYPES.map((type) => {
            const Icon = type.icon;
            const active = selectedType === type.key;
            return (
              <button
                key={type.key}
                type="button"
                onClick={() => {
                  setSelectedType(type.key);
                  setError(null);
                }}
                className={`group flex flex-col items-start rounded-sm border p-5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-primary bg-primary/10 shadow-[0_0_24px_rgba(255,107,0,0.08)]"
                    : "border-border-sharp bg-bg-elevated hover:border-primary/40"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-sm border ${
                      active
                        ? "border-primary/50 bg-primary/20 text-primary"
                        : "border-border-sharp bg-bg-base text-text-sub group-hover:text-primary"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  {active && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                  )}
                </div>

                <h3 className="mt-4 font-sans text-base font-bold text-text-main">
                  {type.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-primary/90">
                  {type.subtitle}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-text-dim">
                  {type.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {type.focusTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-sm border border-border-sharp bg-bg-base/80 px-2 py-0.5 font-mono text-[10px] text-text-sub"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Interview Configuration Flow */}
      <section className="rounded-sm border border-border-sharp bg-bg-elevated p-6 sm:p-8">
        <div className="mb-6 border-b border-border-sharp pb-4">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            Step 2
          </p>
          <h2 className="mt-1 font-sans text-xl font-bold text-text-main">
            Configure Your Session
          </h2>
          <p className="mt-1 text-xs text-text-dim">
            Selected Mode:{" "}
            <span className="font-semibold text-text-main">
              {selectedTypeMeta.title}
            </span>
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <label
              htmlFor="interview-company"
              className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub"
            >
              <Building2 className="h-3.5 w-3.5 text-primary" />
              Company Selection
            </label>
            <select
              id="interview-company"
              value={selectedCompanyKey}
              onChange={(e) => setSelectedCompanyKey(e.target.value)}
              className="w-full rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5 text-sm text-text-main focus:border-primary focus:outline-none"
            >
              <option value="GENERAL">General / Any Company</option>
              {companies.map((company) => (
                <option key={company.key} value={company.key}>
                  {company.key} — {company.companyType}
                </option>
              ))}
            </select>
            {selectedCompany && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-text-dim">
                <span className="rounded-sm border border-border-sharp bg-bg-base px-2 py-0.5 font-mono text-text-sub">
                  {selectedCompany.companyType}
                </span>
                <span>
                  {selectedCompany.recruitmentRoundCount} verified hiring rounds
                </span>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="interview-role"
              className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub"
            >
              <Briefcase className="h-3.5 w-3.5 text-primary" />
              Target Job Role
            </label>
            <input
              id="interview-role"
              type="text"
              value={jobRole}
              onChange={(e) => {
                setJobRole(e.target.value);
                setError(null);
              }}
              placeholder="e.g., Software Engineer, Systems Engineer"
              className="w-full rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-sub/60 focus:border-primary focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {roleSuggestions.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setJobRole(role)}
                  className={`rounded-sm border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                    jobRole === role
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border-sharp bg-bg-base text-text-dim hover:border-primary/40 hover:text-text-main"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Difficulty
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {DIFFICULTIES.map((item) => {
                const active = difficulty === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDifficulty(item.value)}
                    className={`rounded-sm border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-primary bg-primary/10 text-text-main"
                        : "border-border-sharp bg-bg-base text-text-dim hover:border-primary/40"
                    }`}
                  >
                    <div
                      className={`text-sm font-bold ${
                        active ? "text-primary" : "text-text-main"
                      }`}
                    >
                      {item.value}
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-text-sub">
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Duration
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {DURATIONS.map((item) => {
                const active = duration === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDuration(item.value)}
                    className={`rounded-sm border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-primary bg-primary/10 text-text-main"
                        : "border-border-sharp bg-bg-base text-text-dim hover:border-primary/40"
                    }`}
                  >
                    <div
                      className={`text-sm font-bold ${
                        active ? "text-primary" : "text-text-main"
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-text-sub">
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Resume Selection / Upload */}
        <div className="mt-6 border-t border-border-sharp pt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub">
              <FileText className="h-3.5 w-3.5 text-primary" />
              Private Resume Selection or Upload
            </span>
            <Link
              href="/resume"
              className="text-xs font-medium text-primary hover:underline"
            >
              Open Resume Analyzer &rarr;
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              disabled={!isSignedIn || !existingResume}
              onClick={() => {
                setResumeSource("saved");
                setError(null);
              }}
              className={`flex flex-col items-start rounded-sm border p-4 text-left transition-all ${
                !isSignedIn || !existingResume
                  ? "border-border-sharp bg-bg-base/50 opacity-75 cursor-not-allowed"
                  : resumeSource === "saved"
                    ? "border-primary bg-primary/10 cursor-pointer"
                    : "border-border-sharp bg-bg-base hover:border-primary/40 cursor-pointer"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-sm font-bold text-text-main">
                  Use Saved SkillForge Resume
                </span>
                {resumeSource === "saved" && existingResume && (
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                )}
              </div>
              {loadingResume ? (
                <span className="mt-1.5 text-xs text-text-sub">
                  Checking your saved resume...
                </span>
              ) : !isSignedIn ? (
                <span className="mt-1.5 text-xs text-text-dim">
                  Sign in to link your existing SkillForge resume.
                </span>
              ) : existingResume ? (
                <span className="mt-1.5 text-xs text-text-dim">
                  {existingResume.title}
                  {existingResume.headline
                    ? ` · ${existingResume.headline}`
                    : ""}
                </span>
              ) : (
                <span className="mt-1.5 text-xs text-text-dim">
                  No saved resume found yet. Create one in Resume Analyzer or
                  upload a file.
                </span>
              )}
            </button>

            <div
              className={`flex flex-col items-start justify-between rounded-sm border p-4 transition-all ${
                resumeSource === "upload" && uploadedFile
                  ? "border-primary bg-primary/10"
                  : "border-border-sharp bg-bg-base"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-bold text-text-main">
                  Upload Resume File
                </span>
                {resumeSource === "upload" && uploadedFile && (
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                )}
              </div>
              <p className="mt-1 text-xs text-text-dim">
                {analyzingResume
                  ? "Analyzing resume text..."
                  : uploadedFile
                    ? `Selected: ${uploadedFile.name} (${uploadedFile.sizeKb} KB)`
                    : "PDF, DOC, DOCX, or TXT (max 5 MB, private to your session)"}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-elevated px-3 py-1.5 text-xs font-semibold text-text-main transition-colors hover:border-primary/60 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-primary" />
                {uploadedFile ? "Change File" : "Choose File"}
              </button>
            </div>
          </div>

          {!isSignedIn && authStatus !== "loading" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-sharp bg-bg-base/70 px-4 py-2.5 text-xs text-text-dim">
              <span>
                Sign in to start a live persistent interview and link your
                SkillForge resume.
              </span>
              <Link
                href="/login"
                className="font-semibold text-primary hover:underline"
              >
                Sign In &rarr;
              </Link>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-5 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
            {error}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border-sharp pt-6">
          <div className="text-xs text-text-dim">
            <span className="font-semibold text-text-main">Summary:</span>{" "}
            {selectedTypeMeta.title} ·{" "}
            {selectedCompany ? selectedCompany.key : "General"} · {difficulty} ·{" "}
            {duration} min
          </div>
          <button
            type="button"
            disabled={starting}
            onClick={handleStartInterview}
            className="inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 font-sans text-sm font-bold text-bg-base shadow-[0_0_20px_rgba(255,107,0,0.25)] transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {starting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Starting Interview...
              </>
            ) : (
              <>
                Start AI Interview
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </section>

      {/* Recent Saved Sessions */}
      {isSignedIn && recentSessions.length > 0 && (
        <section className="mt-8 rounded-sm border border-border-sharp bg-bg-elevated p-6">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <h2 className="font-sans text-base font-bold text-text-main">
              Recent Interview Sessions
            </h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {recentSessions.map((sess) => (
              <button
                key={sess.id}
                type="button"
                onClick={() => {
                  setActiveSession(sess);
                  setError(null);
                }}
                className="flex items-center justify-between rounded-sm border border-border-sharp bg-bg-base p-4 text-left transition-colors hover:border-primary/50 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-text-main">
                    {sess.company || "General"} · {sess.jobRole}
                  </p>
                  <p className="mt-1 text-xs text-text-dim">
                    {sess.interviewType.toUpperCase()} · {sess.difficulty} · Q
                    {sess.questionCount}/{sess.maxQuestions}
                  </p>
                </div>
                <span
                  className={`ml-3 shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    sess.status === "COMPLETED"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                      : "border-primary/40 bg-primary/10 text-primary"
                  }`}
                >
                  {sess.status === "COMPLETED"
                    ? sess.evaluation
                      ? `Score ${sess.evaluation.overallScore}`
                      : "Review"
                    : "Resume"}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
