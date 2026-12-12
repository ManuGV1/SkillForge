"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Upload,
  FileText,
  Loader2,
  Code2,
  Cpu,
  GraduationCap,
  FolderGit2,
  History,
  RotateCcw,
  Target,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { ResumeData } from "./ResumePreview";
import {
  AssessmentDifficulty,
  ExtractedResumeProfile,
  ResumeAssessmentEvaluation,
  ResumeAssessmentQuestion,
} from "@/lib/resume/resumeAssessment";

interface SkillAssessmentPanelProps {
  resumeData: ResumeData;
}

interface AssessmentHistoryItem {
  id: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  skillsTested: string[];
  startedAt: string;
  endedAt: string | null;
}

const DIFF_LABELS: Record<AssessmentDifficulty, string> = {
  EASY: "Beginner",
  MEDIUM: "Intermediate",
  HARD: "Advanced",
};

export default function SkillAssessmentPanel({ resumeData }: SkillAssessmentPanelProps) {
  const [profile, setProfile] = useState<ExtractedResumeProfile | null>(null);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<AssessmentDifficulty | "ALL">("ALL");
  const [rawText, setRawText] = useState<string>("");
  const [showUploadBox, setShowUploadBox] = useState<boolean>(false);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [extracting, setExtracting] = useState<boolean>(false);

  const [questions, setQuestions] = useState<ResumeAssessmentQuestion[]>([]);
  const [generationMode, setGenerationMode] = useState<"AI_GEMINI" | "RUBRIC_FALLBACK" | null>(
    null
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<ResumeAssessmentEvaluation | null>(null);
  const [updatedReadiness, setUpdatedReadiness] = useState<number | null>(null);

  const [generating, setGenerating] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [aiConfigured, setAiConfigured] = useState<boolean>(false);

  const loadHistory = async () => {
    try {
      const res = await fetch("/api/resume/assessment");
      const data = await res.json();
      if (res.ok && data.success) {
        setHistory(data.history || []);
        setAiConfigured(Boolean(data.aiConfigured));
      }
    } catch {
      // Ignore network errors on history refresh
    }
  };

  // Extract from current ResumeData on mount / resumeData change
  useEffect(() => {
    let active = true;
    const runInitialExtraction = async () => {
      try {
        const res = await fetch("/api/resume/assessment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extract",
            resumeData,
            rawText: rawText || undefined,
          }),
        });
        const data = await res.json();
        if (!active) return;
        if (data.success && data.profile) {
          setProfile(data.profile);
          setSelectedSkills(data.profile.allSkills || []);
        }
      } catch {
        // Ignore initial extraction network errors
      }
    };

    const fetchHistory = async () => {
      try {
        const res = await fetch("/api/resume/assessment");
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.success) {
          setHistory(data.history || []);
          setAiConfigured(Boolean(data.aiConfigured));
        }
      } catch {
        // Ignore network errors on history refresh
      }
    };

    void runInitialExtraction();
    void fetchHistory();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeData]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadWarning(null);
    setExtracting(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/resume/assessment", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to parse uploaded resume");
      }
      if (data.extractedText) setRawText(data.extractedText);
      if (data.warning) setUploadWarning(data.warning);
      if (data.profile) {
        setProfile(data.profile);
        setSelectedSkills(data.profile.allSkills || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process file");
    } finally {
      setExtracting(false);
    }
  };

  const handleReExtractText = async () => {
    setError(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/resume/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "extract",
          resumeData,
          rawText: rawText || undefined,
        }),
      });
      const data = await res.json();
      if (data.success && data.profile) {
        setProfile(data.profile);
        setSelectedSkills(data.profile.allSkills || []);
      }
    } catch {
      setError("Failed to extract skills from text");
    } finally {
      setExtracting(false);
    }
  };

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleStartAssessment = async () => {
    setError(null);
    setEvaluation(null);
    setAnswers({});
    setGenerating(true);

    try {
      const res = await fetch("/api/resume/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          resumeData,
          rawText: rawText || undefined,
          selectedSkills,
          difficulty,
          maxQuestions: 8,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not generate skill assessment");
      }
      setQuestions(data.questions || []);
      setGenerationMode(data.generationMode || "RUBRIC_FALLBACK");
      setAiConfigured(Boolean(data.aiConfigured));
      setStartedAt(new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate assessment");
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitAssessment = async () => {
    if (questions.length === 0) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/resume/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          questions,
          answers,
          startedAt,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to evaluate assessment");
      }
      setEvaluation(data.evaluation);
      if (typeof data.updatedResumeReadiness === "number") {
        setUpdatedReadiness(data.updatedResumeReadiness);
      }
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = useMemo(
    () => questions.filter((q) => typeof answers[q.id] === "number").length,
    [questions, answers]
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header & Integrity Notice */}
      <div className="p-5 sm:p-6 rounded-sm bg-gradient-to-br from-bg-surface via-bg-elevated/80 to-bg-surface border border-primary/30 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-primary/20 text-primary border border-primary/30 font-bold uppercase tracking-wider">
                Resume-Based Skill Verification
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-base border border-border-sharp text-text-dim uppercase">
                {aiConfigured ? "Gemini AI + Rubric" : "Deterministic Rubric Engine"}
              </span>
              {updatedReadiness !== null && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-emerald-950/50 border border-emerald-800/50 text-emerald-300">
                  Resume Readiness: {updatedReadiness}%
                </span>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-text-main tracking-tight uppercase">
              Test Your Claimed Resume Skills &amp; Projects
            </h2>
            <p className="font-sans text-xs sm:text-sm text-text-dim max-w-3xl leading-relaxed">
              SkillForge extracts your claimed languages, frameworks, tools, and projects from your resume and generates tailored technical, coding, and project-defense questions. Skills are only marked strong when proven through assessment answers.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowUploadBox((prev) => !prev)}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm border border-border-sharp bg-bg-base hover:border-primary/50 text-text-main font-sans text-xs font-semibold uppercase tracking-wider transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-primary" />
            {showUploadBox ? "Hide Upload / Paste" : "Upload PDF / Paste Resume"}
          </button>
        </div>

        {/* Optional External Resume Upload / Paste */}
        {showUploadBox && (
          <div className="p-4 rounded-sm bg-bg-base/80 border border-border-sharp space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-bg-surface border border-primary/40 hover:bg-primary/10 text-primary font-mono text-xs cursor-pointer">
                <FileText className="h-3.5 w-3.5" />
                <span>Choose .pdf or .txt Resume</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <span className="font-mono text-[10px] text-text-sub">
                Max 5 MB • Merged with your SkillForge Resume Builder profile
              </span>
            </div>

            {uploadWarning && (
              <div className="p-2.5 rounded-sm bg-amber-950/30 border border-amber-800/40 text-xs text-amber-300 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{uploadWarning}</span>
              </div>
            )}

            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Or paste raw resume text here (skills, projects, tools, education)..."
              className="w-full bg-bg-surface border border-border-sharp rounded-sm p-3 text-xs font-sans text-text-main placeholder:text-text-dim focus:outline-none focus:border-primary"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleReExtractText}
                disabled={extracting}
                className="px-3.5 py-1.5 rounded-sm bg-primary text-bg-base font-sans text-xs font-bold uppercase tracking-wider hover:bg-primary-dim disabled:opacity-50"
              >
                {extracting ? "Extracting..." : "Re-Extract Skills"}
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-sm bg-rose-950/40 border border-rose-800/50 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Extracted Resume Profile + Configuration */}
      {profile && questions.length === 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Extracted Skills Selector */}
          <div className="lg:col-span-8 p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-sharp/50 pb-3">
              <div>
                <span className="font-mono text-[10px] text-primary font-bold uppercase tracking-wider">
                  Step 1 • Select Skills to Assess
                </span>
                <h3 className="font-display text-base font-bold text-text-main">
                  Detected Resume Skills ({profile.allSkills.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSkills(profile.allSkills)}
                  className="font-mono text-[10px] px-2.5 py-1 rounded-sm border border-primary/40 text-primary hover:bg-primary/10"
                >
                  Select All ({profile.allSkills.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSkills([])}
                  className="font-mono text-[10px] px-2.5 py-1 rounded-sm border border-border-sharp text-text-sub hover:text-text-main"
                >
                  Clear
                </button>
              </div>
            </div>

            {profile.allSkills.length === 0 ? (
              <p className="font-sans text-xs text-text-dim py-4">
                No technical skills detected yet. Add skills in the Resume Builder tab or paste your resume text above.
              </p>
            ) : (
              <div className="space-y-4">
                {[
                  { label: "Programming Languages", items: profile.programmingLanguages, icon: Code2 },
                  { label: "Frameworks & Libraries", items: profile.frameworksAndLibraries, icon: Sparkles },
                  { label: "Tools & Databases", items: profile.toolsAndPlatforms, icon: Cpu },
                  { label: "CS Fundamentals", items: profile.csFundamentals, icon: GraduationCap },
                ]
                  .filter((g) => g.items.length > 0)
                  .map((group) => {
                    const GroupIcon = group.icon;
                    return (
                      <div key={group.label} className="space-y-2">
                        <span className="font-mono text-[10px] text-text-sub uppercase tracking-wider flex items-center gap-1.5">
                          <GroupIcon className="h-3.5 w-3.5 text-primary" /> {group.label}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {group.items.map((skill) => {
                            const active = selectedSkills.includes(skill);
                            return (
                              <button
                                key={skill}
                                type="button"
                                onClick={() => toggleSkill(skill)}
                                className={`px-3 py-1.5 rounded-sm font-mono text-xs border transition-all ${
                                  active
                                    ? "border-primary bg-primary/15 text-primary font-bold"
                                    : "border-border-sharp bg-bg-base text-text-dim hover:text-text-main"
                                }`}
                              >
                                {active ? "✓ " : "+ "}
                                {skill}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Projects & Education Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border-sharp/50">
              <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/70 space-y-1.5">
                <span className="font-mono text-[10px] text-emerald-400 uppercase font-bold flex items-center gap-1.5">
                  <FolderGit2 className="h-3.5 w-3.5" /> Detected Projects ({profile.projects.length})
                </span>
                {profile.projects.length === 0 ? (
                  <p className="text-[11px] text-text-dim">No projects listed yet.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-text-dim">
                    {profile.projects.map((p) => (
                      <li key={p.title} className="truncate">
                        • <strong className="text-text-main">{p.title}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/70 space-y-1.5">
                <span className="font-mono text-[10px] text-amber-400 uppercase font-bold flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5" /> Education ({profile.education.length})
                </span>
                {profile.education.length === 0 ? (
                  <p className="text-[11px] text-text-dim">No education entries listed yet.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-text-dim">
                    {profile.education.map((ed, idx) => (
                      <li key={idx} className="truncate">
                        • <strong className="text-text-main">{ed.degree}</strong> — {ed.institution}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Right: Assessment Config & Start */}
          <div className="lg:col-span-4 p-5 rounded-sm bg-bg-surface border border-primary/30 space-y-4">
            <div>
              <span className="font-mono text-[10px] text-primary font-bold uppercase tracking-wider">
                Step 2 • Configure &amp; Launch
              </span>
              <h3 className="font-display text-base font-bold text-text-main mt-0.5">
                Personalized Assessment
              </h3>
            </div>

            <div className="space-y-2">
              <label className="font-mono text-[10px] text-text-sub uppercase block">
                Difficulty Level
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as AssessmentDifficulty | "ALL")}
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-mono text-text-main focus:outline-none focus:border-primary"
              >
                <option value="ALL">Mixed (Beginner + Intermediate + Advanced)</option>
                <option value="EASY">Beginner</option>
                <option value="MEDIUM">Intermediate</option>
                <option value="HARD">Advanced</option>
              </select>
            </div>

            <div className="p-3 rounded-sm bg-bg-base border border-border-sharp/70 text-xs font-mono text-text-dim space-y-1">
              <div>Selected Skills: <strong className="text-text-main">{selectedSkills.length}</strong></div>
              <div>Question Mix: <strong className="text-text-main">MCQ, Coding &amp; Project Defense</strong></div>
            </div>

            <button
              type="button"
              onClick={handleStartAssessment}
              disabled={generating || (selectedSkills.length === 0 && profile.projects.length === 0)}
              className="w-full py-2.5 px-4 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-lg shadow-primary/20"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating Questions...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4" /> Start Skill Assessment
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Active Questions View */}
      {questions.length > 0 && !evaluation && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-sm bg-bg-surface border border-border-sharp">
            <div className="space-y-0.5">
              <span className="font-mono text-[10px] text-primary uppercase font-bold">
                Active Assessment • {generationMode === "AI_GEMINI" ? "Gemini Tailored" : "Rubric Engine"}
              </span>
              <h3 className="font-display text-base font-bold text-text-main">
                Answer All {questions.length} Questions ({answeredCount}/{questions.length} answered)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuestions([]);
                setAnswers({});
              }}
              className="font-mono text-xs text-text-sub hover:text-text-main flex items-center gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-base border border-border-sharp text-text-main font-bold">
                    Q{idx + 1}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-primary/15 border border-primary/30 text-primary font-bold">
                    {q.skill}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-base border border-border-sharp text-text-dim uppercase">
                    {q.kind.replace("_", " ")}
                  </span>
                  <span className="font-mono text-[10px] text-text-sub uppercase">
                    {DIFF_LABELS[q.difficulty]}
                  </span>
                </div>

                <p className="font-sans text-sm font-medium text-text-main leading-relaxed">
                  {q.prompt}
                </p>

                {q.codeSnippet && (
                  <pre className="p-3 rounded-sm bg-bg-base border border-border-sharp font-mono text-xs text-amber-200 overflow-x-auto">
                    {q.codeSnippet}
                  </pre>
                )}

                <div className="grid grid-cols-1 gap-2 pt-1">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = answers[q.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`p-3 rounded-sm border text-left text-xs font-sans transition-all flex items-start gap-2.5 ${
                          isSelected
                            ? "border-primary bg-primary/10 text-text-main font-semibold"
                            : "border-border-sharp bg-bg-base text-text-dim hover:border-primary/40 hover:text-text-main"
                        }`}
                      >
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm border border-border-sharp shrink-0">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSubmitAssessment}
              disabled={submitting}
              className="px-6 py-3 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Evaluating...
                </>
              ) : (
                <>
                  Submit &amp; Generate Skill Report <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Evaluation Report View */}
      {evaluation && (
        <div className="space-y-6">
          <div className="p-6 rounded-sm bg-bg-surface border border-primary/40 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-sharp/50 pb-4">
              <div>
                <span className="font-mono text-[10px] text-primary font-bold uppercase tracking-wider">
                  Resume Skill Assessment Report
                </span>
                <h3 className="font-display text-xl font-black text-text-main mt-0.5">
                  Score: {evaluation.score}% ({evaluation.correctCount}/{evaluation.totalQuestions} Correct)
                </h3>
                <p className="font-mono text-[11px] text-text-dim mt-1">
                  Evaluation Mode:{" "}
                  {evaluation.evaluationMode === "AI_GEMINI"
                    ? "Gemini AI + Rubric"
                    : "Deterministic Rubric Fallback"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEvaluation(null);
                  setQuestions([]);
                  setAnswers({});
                }}
                className="px-4 py-2 rounded-sm bg-primary text-bg-base font-sans text-xs font-bold uppercase tracking-wider hover:bg-primary-dim flex items-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Take Another Assessment
              </button>
            </div>

            {/* Strong / Needs Improvement / Weak Skills */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-sm bg-bg-base border border-emerald-800/40 space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Strong Skills (≥75%)
                </span>
                {evaluation.strongSkills.length === 0 ? (
                  <p className="text-xs text-text-dim">None scored ≥75% in this attempt.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.strongSkills.map((s) => (
                      <span key={s} className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-emerald-950/50 text-emerald-300 border border-emerald-800/40">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-sm bg-bg-base border border-amber-800/40 space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Needs Improvement (50–74%)
                </span>
                {evaluation.improvementSkills.length === 0 ? (
                  <p className="text-xs text-text-dim">No borderline skills in this attempt.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.improvementSkills.map((s) => (
                      <span key={s} className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-amber-950/50 text-amber-300 border border-amber-800/40">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-sm bg-bg-base border border-rose-800/40 space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1.5">
                  <XCircle className="h-3.5 w-3.5" /> Weak Skills (&lt;50%)
                </span>
                {evaluation.weakSkills.length === 0 ? (
                  <p className="text-xs text-text-dim">No weak skills flagged in this attempt.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.weakSkills.map((s) => (
                      <span key={s} className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-rose-950/50 text-rose-300 border border-rose-800/40">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recommendations */}
            <div className="p-4 rounded-sm bg-bg-base border border-border-sharp space-y-2">
              <span className="font-mono text-[10px] font-bold uppercase text-primary block">
                Personalized Recommendations
              </span>
              <ul className="space-y-1.5 text-xs font-sans text-text-dim list-disc list-inside">
                {evaluation.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
            </div>

            {/* Question-by-Question Review */}
            <div className="space-y-3">
              <span className="font-mono text-[10px] font-bold uppercase text-text-sub block">
                Detailed Question Feedback
              </span>
              {evaluation.questionFeedback.map((fb, idx) => (
                <div
                  key={fb.questionId}
                  className={`p-4 rounded-sm border space-y-1.5 text-xs ${
                    fb.isCorrect
                      ? "bg-emerald-950/15 border-emerald-800/40"
                      : "bg-rose-950/15 border-rose-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-text-main">
                      Q{idx + 1} • {fb.skill} ({DIFF_LABELS[fb.difficulty]})
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase ${
                        fb.isCorrect ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {fb.isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  </div>
                  <p className="text-text-dim">{fb.feedback}</p>
                  <p className="text-text-sub">
                    <strong className="text-text-main">Explanation:</strong> {fb.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Assessment History */}
      <div className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-3">
        <div className="flex items-center justify-between border-b border-border-sharp/50 pb-2.5">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Saved Resume Skill Assessment History
          </span>
          <span className="font-mono text-[10px] text-text-sub">
            {history.length} attempt{history.length === 1 ? "" : "s"}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="font-sans text-xs text-text-dim py-2">
            No resume skill assessments recorded yet. Complete an assessment above to verify your resume skills and update your Readiness Score.
          </p>
        ) : (
          <div className="divide-y divide-border-sharp/40">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-sans font-semibold text-text-main">
                    Score: <span className="text-primary">{item.score}%</span> ({item.correctCount}/
                    {item.totalQuestions} correct)
                  </div>
                  <div className="font-mono text-[10px] text-text-dim">
                    Skills: {item.skillsTested.join(", ") || "General"}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-text-sub">
                  {new Date(item.startedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
