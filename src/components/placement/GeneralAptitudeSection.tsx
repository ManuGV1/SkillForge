"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Calculator,
  BrainCircuit,
  BookOpenCheck,
  BarChart3,
  Timer,
  Search,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Sparkles,
  Target,
  History,
  ArrowRight,
  Layers,
  GraduationCap,
  Zap,
} from "lucide-react";
import { PlacementQuestion } from "@/lib/placement/placementTypes";
import {
  GENERAL_APTITUDE_SECTIONS,
  GeneralAptitudeSectionKey,
  getGeneralAptitudeSection,
} from "@/lib/placement/generalAptitudeData";
import { PlacementAttemptHistoryEntry } from "@/lib/placement/placementDb";

interface GeneralAptitudeSectionProps {
  questions: PlacementQuestion[];
  solvedIds: Set<string>;
  attemptHistory: PlacementAttemptHistoryEntry[];
  onOpenQuestion: (
    q: PlacementQuestion,
    mode: "learn" | "practice",
    listContext: PlacementQuestion[]
  ) => void;
  onStartTimedTest: (config: {
    title: string;
    questions: PlacementQuestion[];
    durationMinutes: number;
    negativeMarking: number;
  }) => void;
}

const DIFFICULTY_LABELS: Record<string, string> = {
  EASY: "Beginner",
  MEDIUM: "Intermediate",
  HARD: "Advanced",
};

const SUBTOPIC_LABELS: Record<string, string> = {
  "number-system": "Number System, LCM & HCF",
  "percentages-pl": "Percentages, Profit & Loss",
  "ratio-ages-partnership": "Ratio, Ages, Partnership & Averages",
  "si-ci": "Simple & Compound Interest",
  "time-work-speed": "Time, Work, Speed & Boats",
  "mixtures-alligations": "Mixtures & Alligations",
  "pnc-probability": "Permutations, Combinations & Probability",
  "series-logarithms": "Progressions & Logarithms",
  "data-interpretation": "Tables, Charts & Caselets",
  "coding-decoding-series": "Series & Coding-Decoding",
  "blood-relations-directions": "Blood Relations & Directions",
  "syllogisms-deduction": "Syllogisms & Deduction",
  "seating-arrangements": "Seating Arrangements",
  "puzzles-ranking": "Puzzles & Order Ranking",
  "clocks-calendars": "Clocks & Calendars",
  "analogies-sufficiency": "Analogies & Data Sufficiency",
  "sentence-correction": "Grammar & Sentence Correction",
  "vocabulary-synonyms": "Vocabulary, Idioms & Synonyms",
  "para-jumbles": "Para Jumbles",
  "reading-comprehension": "Reading Comprehension",
};

export default function GeneralAptitudeSection({
  questions,
  solvedIds,
  attemptHistory,
  onOpenQuestion,
  onStartTimedTest,
}: GeneralAptitudeSectionProps) {
  const [selectedMode, setSelectedMode] = useState<"learn" | "practice" | "test">("learn");
  const [selectedSection, setSelectedSection] = useState<GeneralAptitudeSectionKey>("all");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [testQuestionCount, setTestQuestionCount] = useState<number>(20);
  const [testDurationMins, setTestDurationMins] = useState<number>(25);

  const questionMap = useMemo(() => {
    const map = new Map<string, PlacementQuestion>();
    for (const q of questions) map.set(q.id, q);
    return map;
  }, [questions]);

  // Available topics for the currently selected section
  const availableTopics = useMemo(() => {
    const pool =
      selectedSection === "all"
        ? questions
        : questions.filter((q) => getGeneralAptitudeSection(q) === selectedSection);
    const set = new Set<string>();
    for (const q of pool) set.add(q.subtopic);
    return Array.from(set);
  }, [questions, selectedSection]);

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedSection !== "all" && getGeneralAptitudeSection(q) !== selectedSection) {
        return false;
      }
      if (selectedTopic !== "all" && q.subtopic !== selectedTopic) {
        return false;
      }
      if (selectedDifficulty !== "all" && q.difficulty !== selectedDifficulty) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const inTitle = q.title.toLowerCase().includes(query);
        const inDesc = q.description.toLowerCase().includes(query);
        const inTopic = (SUBTOPIC_LABELS[q.subtopic] || q.subtopic).toLowerCase().includes(query);
        if (!inTitle && !inDesc && !inTopic) return false;
      }
      return true;
    });
  }, [questions, selectedSection, selectedTopic, selectedDifficulty, searchQuery]);

  // Progress & stats across General Aptitude
  const gaSolvedCount = useMemo(
    () => questions.filter((q) => solvedIds.has(q.id)).length,
    [questions, solvedIds]
  );

  const gaAttempts = useMemo(
    () => attemptHistory.filter((a) => questionMap.has(a.questionId)),
    [attemptHistory, questionMap]
  );

  const gaAccuracy = useMemo(() => {
    if (gaAttempts.length === 0) return 0;
    const correct = gaAttempts.filter((a) => a.isCorrect).length;
    return Math.round((correct / gaAttempts.length) * 100);
  }, [gaAttempts]);

  const getSectionIcon = (id: GeneralAptitudeSectionKey) => {
    switch (id) {
      case "quantitative-aptitude":
        return <Calculator className="h-4 w-4 text-amber-400" />;
      case "logical-reasoning":
        return <BrainCircuit className="h-4 w-4 text-blue-400" />;
      case "verbal-ability":
        return <BookOpenCheck className="h-4 w-4 text-emerald-400" />;
      case "data-interpretation":
        return <BarChart3 className="h-4 w-4 text-purple-400" />;
      default:
        return <Layers className="h-4 w-4 text-primary" />;
    }
  };

  const getDifficultyBadgeStyle = (diff: string) => {
    switch (diff) {
      case "EASY":
        return "text-emerald-400 bg-emerald-950/40 border-emerald-800/40";
      case "MEDIUM":
        return "text-amber-400 bg-amber-950/40 border-amber-800/40";
      case "HARD":
        return "text-rose-400 bg-rose-950/40 border-rose-800/40";
      default:
        return "text-text-dim bg-bg-base border-border-sharp";
    }
  };

  const handleLaunchTest = () => {
    const pool = filteredQuestions.length >= 5 ? filteredQuestions : questions;
    // Shuffle deterministically-fairly using Fisher-Yates
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const chosen = copy.slice(0, Math.min(testQuestionCount, copy.length));
    const sectionLabel =
      GENERAL_APTITUDE_SECTIONS.find((s) => s.id === selectedSection)?.label || "General Aptitude";

    onStartTimedTest({
      title: `General Aptitude Test — ${sectionLabel}`,
      questions: chosen,
      durationMinutes: testDurationMins,
      negativeMarking: 0.25,
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-sm bg-gradient-to-br from-bg-surface via-bg-elevated/80 to-bg-surface border border-primary/30 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-primary/20 text-primary border border-primary/30 font-bold uppercase tracking-wider">
                Independent of Company Tracks
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-emerald-950/40 text-emerald-400 border border-emerald-800/40 uppercase tracking-wider">
                {questions.length} Original Questions
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-text-main tracking-tight uppercase">
              General Aptitude Mastery Hub
            </h2>
            <p className="font-sans text-xs sm:text-sm text-text-dim max-w-3xl leading-relaxed">
              Build core Quantitative, Logical Reasoning, Verbal Ability, and Data Interpretation speed without needing a company filter. Switch freely between Learn, Practice, and Timed Test modes.
            </p>
          </div>

          {/* Live Progress Summary */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="px-3.5 py-2.5 rounded-sm bg-bg-base border border-border-sharp text-center">
              <span className="font-mono text-[9px] text-text-sub uppercase block">Solved</span>
              <span className="font-display text-lg font-black text-primary">
                {gaSolvedCount}/{questions.length}
              </span>
            </div>
            <div className="px-3.5 py-2.5 rounded-sm bg-bg-base border border-border-sharp text-center">
              <span className="font-mono text-[9px] text-text-sub uppercase block">Accuracy</span>
              <span className="font-display text-lg font-black text-text-main">{gaAccuracy}%</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-sm bg-bg-base border border-border-sharp text-center">
              <span className="font-mono text-[9px] text-text-sub uppercase block">Attempts</span>
              <span className="font-display text-lg font-black text-text-main">
                {gaAttempts.length}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Practice Modes Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border-sharp/50">
          <button
            type="button"
            onClick={() => setSelectedMode("learn")}
            className={`p-3.5 rounded-sm border text-left transition-all flex items-start gap-3 ${
              selectedMode === "learn"
                ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                : "border-border-sharp bg-bg-base/70 hover:bg-bg-elevated"
            }`}
          >
            <GraduationCap
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                selectedMode === "learn" ? "text-primary" : "text-text-sub"
              }`}
            />
            <div>
              <div className="font-sans text-xs font-bold text-text-main uppercase tracking-wider">
                1. Learn Mode
              </div>
              <p className="font-sans text-[11px] text-text-dim mt-0.5">
                Solve with progressive hints, formulas, and step-by-step explanations.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMode("practice")}
            className={`p-3.5 rounded-sm border text-left transition-all flex items-start gap-3 ${
              selectedMode === "practice"
                ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                : "border-border-sharp bg-bg-base/70 hover:bg-bg-elevated"
            }`}
          >
            <Zap
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                selectedMode === "practice" ? "text-primary" : "text-text-sub"
              }`}
            />
            <div>
              <div className="font-sans text-xs font-bold text-text-main uppercase tracking-wider">
                2. Practice Mode
              </div>
              <p className="font-sans text-[11px] text-text-dim mt-0.5">
                Solve independently without hints; get instant evaluation and feedback.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMode("test")}
            className={`p-3.5 rounded-sm border text-left transition-all flex items-start gap-3 ${
              selectedMode === "test"
                ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                : "border-border-sharp bg-bg-base/70 hover:bg-bg-elevated"
            }`}
          >
            <Timer
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                selectedMode === "test" ? "text-primary" : "text-text-sub"
              }`}
            />
            <div>
              <div className="font-sans text-xs font-bold text-text-main uppercase tracking-wider">
                3. Test Mode
              </div>
              <p className="font-sans text-[11px] text-text-dim mt-0.5">
                Timed assessment with scoring, accuracy, and category breakdown.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 4 Section Cards + All */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {GENERAL_APTITUDE_SECTIONS.map((sec) => {
          const secQuestions =
            sec.id === "all"
              ? questions
              : questions.filter((q) => getGeneralAptitudeSection(q) === sec.id);
          const secSolved = secQuestions.filter((q) => solvedIds.has(q.id)).length;
          const pct =
            secQuestions.length > 0 ? Math.round((secSolved / secQuestions.length) * 100) : 0;
          const isSelected = selectedSection === sec.id;

          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setSelectedSection(sec.id);
                setSelectedTopic("all");
              }}
              className={`p-3.5 rounded-sm border text-left transition-all flex flex-col justify-between space-y-2.5 ${
                isSelected
                  ? "border-primary bg-bg-elevated ring-1 ring-primary/40"
                  : "border-border-sharp bg-bg-surface hover:bg-bg-elevated/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {getSectionIcon(sec.id)}
                <span className="font-mono text-[10px] text-text-dim">
                  {secQuestions.length} Qs
                </span>
              </div>
              <div>
                <h3 className="font-sans text-xs font-bold text-text-main line-clamp-1">
                  {sec.label}
                </h3>
                <p className="font-sans text-[10px] text-text-dim line-clamp-1 mt-0.5">
                  {sec.description}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[9px] text-text-sub">
                  <span>
                    {secSolved}/{secQuestions.length} solved
                  </span>
                  <span className={isSelected ? "text-primary font-bold" : ""}>{pct}%</span>
                </div>
                <div className="h-1 w-full bg-bg-base rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-bg-surface border border-border-sharp rounded-sm">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-dim" />
          <input
            type="text"
            placeholder="Search aptitude questions, formulas, topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-bg-base border border-border-sharp rounded-sm pl-9 pr-3 py-2 text-xs font-sans text-text-main placeholder:text-text-dim focus:outline-none focus:border-primary"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-sans text-text-main focus:outline-none focus:border-primary"
          >
            <option value="all">All Topics ({availableTopics.length})</option>
            {availableTopics.map((topic) => (
              <option key={topic} value={topic}>
                {SUBTOPIC_LABELS[topic] || topic}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-sans text-text-main focus:outline-none focus:border-primary"
          >
            <option value="all">All Levels (Beginner–Advanced)</option>
            <option value="EASY">Beginner</option>
            <option value="MEDIUM">Intermediate</option>
            <option value="HARD">Advanced</option>
          </select>
        </div>

        <div className="md:col-span-1 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              setSelectedSection("all");
              setSelectedTopic("all");
              setSelectedDifficulty("all");
              setSearchQuery("");
            }}
            title="Reset Filters"
            className="w-full md:w-auto px-3 py-2 rounded-sm border border-border-sharp bg-bg-base text-text-dim hover:text-primary hover:border-primary/50 text-xs font-mono flex items-center justify-center gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="md:hidden">Reset</span>
          </button>
        </div>
      </div>

      {/* Test Mode Launcher Card */}
      {selectedMode === "test" ? (
        <div className="p-6 rounded-sm bg-bg-surface border border-primary/40 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-mono text-[10px] text-primary font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" /> Timed Aptitude Assessment
              </span>
              <h3 className="font-display text-lg font-bold text-text-main">
                Configure Your Timed General Aptitude Test
              </h3>
              <p className="font-sans text-xs text-text-dim">
                Draws randomized questions from your active section/topic/level filter ({filteredQuestions.length} matching questions available). Includes -0.25 negative marking, category breakdown, and full solution review.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border-sharp/50">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] text-text-sub uppercase block">
                Number of Questions
              </label>
              <select
                value={testQuestionCount}
                onChange={(e) => setTestQuestionCount(Number(e.target.value))}
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-mono text-text-main focus:outline-none focus:border-primary"
              >
                <option value={10}>10 Questions (Quick Sprint)</option>
                <option value={20}>20 Questions (Standard)</option>
                <option value={30}>30 Questions (Full Mock)</option>
                <option value={50}>50 Questions (Marathon)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] text-text-sub uppercase block">
                Duration
              </label>
              <select
                value={testDurationMins}
                onChange={(e) => setTestDurationMins(Number(e.target.value))}
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-mono text-text-main focus:outline-none focus:border-primary"
              >
                <option value={15}>15 Minutes</option>
                <option value={25}>25 Minutes</option>
                <option value={40}>40 Minutes</option>
                <option value={60}>60 Minutes</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleLaunchTest}
                className="w-full py-2.5 px-4 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg shadow-primary/20"
              >
                <Timer className="h-4 w-4" />
                Start Timed Test
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Learn / Practice Question List */
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-text-sub">
            <span>
              Showing {filteredQuestions.length} of {questions.length} General Aptitude questions (
              {selectedMode === "learn" ? "Learn Mode" : "Practice Mode"})
            </span>
            <span className="text-primary flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" />
              {selectedMode === "learn"
                ? "Hints & Step-by-Step Solutions Enabled"
                : "Independent Solve • Instant Grading"}
            </span>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="p-10 text-center border border-dashed border-border-sharp rounded-sm bg-bg-surface/40 space-y-3">
              <p className="font-sans text-sm text-text-sub">
                No General Aptitude questions match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedSection("all");
                  setSelectedTopic("all");
                  setSelectedDifficulty("all");
                  setSearchQuery("");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-primary text-bg-base font-sans text-xs font-semibold uppercase tracking-wider"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredQuestions.map((q) => {
                const isSolved = solvedIds.has(q.id);
                const sectionKey = getGeneralAptitudeSection(q);

                return (
                  <div
                    key={q.id}
                    className="p-4 sm:p-5 rounded-sm border border-border-sharp bg-bg-surface hover:border-primary/50 transition-all flex flex-col justify-between gap-4 group"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-[9px] font-bold px-2 py-0.5 border rounded-sm uppercase tracking-wider ${getDifficultyBadgeStyle(
                            q.difficulty
                          )}`}
                        >
                          {DIFFICULTY_LABELS[q.difficulty] || q.difficulty}
                        </span>
                        <span className="font-mono text-[10px] text-text-sub uppercase">
                          {sectionKey.replace("-", " ")} • {SUBTOPIC_LABELS[q.subtopic] || q.subtopic}
                        </span>
                        {isSolved && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> Solved
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-sm sm:text-base font-bold text-text-main group-hover:text-primary transition-colors">
                        {q.title}
                      </h3>
                      <p className="font-sans text-xs text-text-dim line-clamp-2 leading-relaxed">
                        {q.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border-sharp/40">
                      <span className="font-mono text-[10px] text-text-sub flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {q.hints?.length || 0} hints
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenQuestion(q, selectedMode, filteredQuestions)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-primary/10 hover:bg-primary text-primary hover:text-bg-base border border-primary/30 font-sans text-xs font-bold uppercase tracking-wider transition-colors"
                      >
                        {selectedMode === "learn" ? "Study & Solve" : "Solve Now"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Recent Attempt History */}
      <div className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-3">
        <div className="flex items-center justify-between border-b border-border-sharp/50 pb-2.5">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Recent General Aptitude Attempt History
          </span>
          <span className="font-mono text-[10px] text-text-sub">
            {gaAttempts.length} recorded attempt{gaAttempts.length === 1 ? "" : "s"}
          </span>
        </div>

        {gaAttempts.length === 0 ? (
          <p className="font-sans text-xs text-text-dim py-2">
            No General Aptitude attempts recorded yet. Solve a question in Learn, Practice, or Test mode to see your attempt history here.
          </p>
        ) : (
          <div className="divide-y divide-border-sharp/40">
            {gaAttempts.slice(0, 10).map((att) => {
              const q = questionMap.get(att.questionId);
              if (!q) return null;
              return (
                <div
                  key={att.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {att.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="font-sans font-semibold text-text-main truncate block">
                        {q.title}
                      </span>
                      <span className="font-mono text-[10px] text-text-dim">
                        {DIFFICULTY_LABELS[q.difficulty] || q.difficulty} •{" "}
                        {SUBTOPIC_LABELS[q.subtopic] || q.subtopic}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                        att.isCorrect
                          ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/40"
                          : "bg-rose-950/40 text-rose-400 border border-rose-800/40"
                      }`}
                    >
                      {att.isCorrect ? "CORRECT" : "INCORRECT"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenQuestion(
                          q,
                          selectedMode === "test" ? "learn" : selectedMode,
                          questions
                        )
                      }
                      className="font-mono text-[10px] text-primary hover:underline"
                    >
                      Review
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
