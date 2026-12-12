import zlib from "zlib";
import { ResumeData } from "@/components/resume/ResumePreview";

export type SkillCategoryType =
  | "language"
  | "framework"
  | "tool"
  | "fundamental";

export type AssessmentDifficulty = "EASY" | "MEDIUM" | "HARD";

export type AssessmentQuestionKind =
  | "MCQ"
  | "TECHNICAL"
  | "CODING"
  | "PROJECT_INTERVIEW";

export interface ExtractedResumeProfile {
  programmingLanguages: string[];
  frameworksAndLibraries: string[];
  toolsAndPlatforms: string[];
  csFundamentals: string[];
  allSkills: string[];
  education: Array<{
    degree: string;
    institution: string;
    branch?: string;
    gradYear?: string;
  }>;
  projects: Array<{
    title: string;
    techStack: string;
    description: string;
  }>;
}

export interface ResumeAssessmentQuestion {
  id: string;
  skill: string;
  kind: AssessmentQuestionKind;
  difficulty: AssessmentDifficulty;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  projectTitle?: string;
}

export interface SkillPerformanceBreakdown {
  skill: string;
  attempted: number;
  correct: number;
  accuracy: number;
  status: "STRONG" | "NEEDS_IMPROVEMENT" | "WEAK";
}

export interface ResumeAssessmentEvaluation {
  score: number;
  accuracy: number;
  correctCount: number;
  totalQuestions: number;
  evaluationMode: "AI_GEMINI" | "RUBRIC_FALLBACK";
  aiConfigured: boolean;
  strongSkills: string[];
  improvementSkills: string[];
  weakSkills: string[];
  skillBreakdown: SkillPerformanceBreakdown[];
  questionFeedback: Array<{
    questionId: string;
    skill: string;
    kind: AssessmentQuestionKind;
    difficulty: AssessmentDifficulty;
    isCorrect: boolean;
    selectedAnswer: number;
    correctAnswer: number;
    explanation: string;
    feedback: string;
  }>;
  recommendations: string[];
}

// ─── Skill Taxonomy for Deterministic Extraction ─────────────────────────────
const LANGUAGE_KEYWORDS = [
  "TypeScript", "JavaScript", "Python", "Java", "C++", "C#", "C", "Go",
  "Rust", "SQL", "PHP", "Ruby", "Kotlin", "Swift", "Dart",
];

const FRAMEWORK_KEYWORDS = [
  "React", "Next.js", "Node.js", "Express", "Tailwind CSS", "Angular", "Vue",
  "Spring Boot", "Django", "Flask", "FastAPI", "Redux", "GraphQL",
];

const TOOL_KEYWORDS = [
  "Git", "GitHub", "Docker", "Kubernetes", "PostgreSQL", "MySQL", "MongoDB",
  "Redis", "Prisma", "AWS", "Azure", "GCP", "Vercel", "Linux", "Postman", "VS Code",
];

const FUNDAMENTAL_KEYWORDS = [
  "Data Structures & Algorithms", "DSA", "Object-Oriented Programming", "OOPs",
  "System Design", "DBMS", "Operating Systems", "Computer Networks", "REST API",
];

function matchKeywordsFromText(text: string, keywords: string[]): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const kw of keywords) {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9+#.])${escaped}([^a-z0-9+#.]|$)`, "i");
    if (regex.test(lower)) {
      found.push(kw);
    }
  }
  return found;
}

/**
 * Extracts readable text from a plain text or simple PDF buffer using built-in zlib.
 * Never fabricates content if a PDF is scanned/encrypted.
 */
export function extractTextFromUploadedBuffer(
  buffer: Buffer,
  fileName: string
): { text: string; warning?: string } {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
    return { text: buffer.toString("utf-8") };
  }

  if (lowerName.endsWith(".pdf")) {
    const rawLatin = buffer.toString("latin1");
    const collectedChunks: string[] = [];

    // Extract text from uncompressed literal strings
    const extractTextOperators = (content: string) => {
      const tjMatches = content.match(/\(([^()\\]{2,200})\)\s*Tj/g) || [];
      for (const m of tjMatches) {
        const inner = m.replace(/^\(/, "").replace(/\)\s*Tj$/, "");
        if (/[a-zA-Z0-9]/.test(inner)) collectedChunks.push(inner);
      }
      const tjArrayMatches = content.match(/\[(.*?)\]\s*TJ/g) || [];
      for (const arr of tjArrayMatches) {
        const parts = arr.match(/\(([^()\\]+)\)/g) || [];
        const joined = parts.map((p) => p.slice(1, -1)).join("");
        if (joined.trim().length > 1 && /[a-zA-Z0-9]/.test(joined)) {
          collectedChunks.push(joined);
        }
      }
    };

    extractTextOperators(rawLatin);

    // Also attempt zlib decompression on FlateDecode streams
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;
    while ((match = streamRegex.exec(rawLatin)) !== null) {
      const streamBuf = Buffer.from(match[1], "latin1");
      try {
        const inflated = zlib.inflateSync(streamBuf).toString("latin1");
        extractTextOperators(inflated);
      } catch {
        // Ignore non-deflate streams
      }
    }

    const extracted = collectedChunks
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (extracted.length < 30) {
      return {
        text: "",
        warning:
          "Could not extract readable text from this PDF (it may be scanned or use custom font encoding). Please paste your resume text or use your saved SkillForge Resume.",
      };
    }

    return { text: extracted };
  }

  return {
    text: "",
    warning: "Unsupported file type. Please upload a .pdf or .txt resume, or paste text directly.",
  };
}

/**
 * Extracts structured technical skills, education, and projects from saved ResumeData
 * and optional uploaded/pasted resume text.
 */
export function extractResumeProfile(
  resume: Partial<ResumeData> | null,
  rawResumeText?: string
): ExtractedResumeProfile {
  const langs = new Set<string>();
  const frameworks = new Set<string>();
  const tools = new Set<string>();
  const fundamentals = new Set<string>();
  const otherDetected = new Set<string>();

  const combinedTextParts: string[] = [];
  if (rawResumeText) combinedTextParts.push(rawResumeText);
  if (resume?.headline) combinedTextParts.push(resume.headline);
  if (resume?.summary) combinedTextParts.push(resume.summary);

  // Parse explicit skillsJson categories
  if (Array.isArray(resume?.skills)) {
    for (const cat of resume.skills) {
      if (cat?.items) {
        combinedTextParts.push(cat.items);
        const tokens = cat.items
          .split(/[,;|/]+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && t.length <= 45);
        for (const token of tokens) {
          otherDetected.add(token);
        }
      }
    }
  }

  // Parse projects
  const projects: ExtractedResumeProfile["projects"] = [];
  if (Array.isArray(resume?.projects)) {
    for (const p of resume.projects) {
      if (p?.title) {
        const stack = p.techStack || "";
        const desc = [p.description || "", ...(p.bullets || [])].join(" ").trim();
        combinedTextParts.push(p.title, stack, desc);
        projects.push({
          title: p.title,
          techStack: stack,
          description: desc,
        });
      }
    }
  }

  // Parse experience bullets for skills
  if (Array.isArray(resume?.experience)) {
    for (const exp of resume.experience) {
      if (exp?.role) combinedTextParts.push(exp.role);
      if (Array.isArray(exp?.bullets)) {
        combinedTextParts.push(exp.bullets.join(" "));
      }
    }
  }

  const fullCorpus = combinedTextParts.join(" \n ");

  for (const l of matchKeywordsFromText(fullCorpus, LANGUAGE_KEYWORDS)) langs.add(l);
  for (const f of matchKeywordsFromText(fullCorpus, FRAMEWORK_KEYWORDS)) frameworks.add(f);
  for (const t of matchKeywordsFromText(fullCorpus, TOOL_KEYWORDS)) tools.add(t);
  for (const c of matchKeywordsFromText(fullCorpus, FUNDAMENTAL_KEYWORDS)) fundamentals.add(c);

  // Merge any custom tokens not already matched in standard taxonomy
  const normalizedKnown = new Set(
    [...langs, ...frameworks, ...tools, ...fundamentals].map((s) => s.toLowerCase())
  );
  for (const tok of otherDetected) {
    if (!normalizedKnown.has(tok.toLowerCase())) {
      tools.add(tok);
    }
  }

  const education: ExtractedResumeProfile["education"] = Array.isArray(resume?.education)
    ? resume.education
        .filter((e) => e?.degree || e?.institution)
        .map((e) => ({
          degree: e.degree || "",
          institution: e.institution || "",
          branch: e.branch,
          gradYear: e.gradYear,
        }))
    : [];

  const allSkills = Array.from(
    new Set([...langs, ...frameworks, ...tools, ...fundamentals])
  );

  return {
    programmingLanguages: Array.from(langs),
    frameworksAndLibraries: Array.from(frameworks),
    toolsAndPlatforms: Array.from(tools),
    csFundamentals: Array.from(fundamentals),
    allSkills,
    education,
    projects,
  };
}

// ─── Curated Skill Assessment Question Bank (Deterministic Fallback & Seed) ──
const SKILL_QUESTION_BANK: Array<Omit<ResumeAssessmentQuestion, "id">> = [
  // TypeScript
  {
    skill: "TypeScript",
    kind: "TECHNICAL",
    difficulty: "EASY",
    prompt: "What is the key difference between `unknown` and `any` in TypeScript?",
    options: [
      "`unknown` requires type narrowing before operations, whereas `any` disables type checking.",
      "`any` is strictly safer at runtime than `unknown`.",
      "`unknown` can only hold primitive numbers and strings.",
      "There is no difference; they are exact aliases.",
    ],
    correctAnswer: 0,
    explanation:
      "`unknown` is the type-safe counterpart of `any`: you can assign anything to `unknown`, but TypeScript forces you to narrow its type before accessing properties or calling it.",
  },
  {
    skill: "TypeScript",
    kind: "CODING",
    difficulty: "MEDIUM",
    prompt: "What does `Partial<User>` produce if `interface User { id: string; age: number; }`?",
    codeSnippet: "type DraftUser = Partial<User>;",
    options: [
      "{ id?: string; age?: number; }",
      "{ id: string; age?: number; }",
      "{ readonly id: string; readonly age: number; }",
      "Omit<User, 'id'>",
    ],
    correctAnswer: 0,
    explanation:
      "The built-in `Partial<T>` utility type transforms every property of `T` into an optional property.",
  },
  // JavaScript
  {
    skill: "JavaScript",
    kind: "CODING",
    difficulty: "EASY",
    prompt: "What is logged to the console by this JavaScript snippet?",
    codeSnippet: "console.log(1); setTimeout(() => console.log(2), 0); Promise.resolve().then(() => console.log(3)); console.log(4);",
    options: ["1, 2, 3, 4", "1, 4, 3, 2", "1, 4, 2, 3", "1, 3, 4, 2"],
    correctAnswer: 1,
    explanation:
      "Synchronous logs (1, 4) run first, then the microtask queue (Promise -> 3) drains before the macrotask queue (setTimeout -> 2).",
  },
  {
    skill: "JavaScript",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "What is a closure in JavaScript?",
    options: [
      "A function bundled together with references to its lexical surrounding scope.",
      "A block statement that immediately garbage-collects all variables.",
      "A syntax error when two functions share the same name.",
      "A method for sealing an object against mutations.",
    ],
    correctAnswer: 0,
    explanation:
      "A closure gives an inner function continued access to variables from its outer lexical environment even after the outer function has returned.",
  },
  // Python
  {
    skill: "Python",
    kind: "CODING",
    difficulty: "EASY",
    prompt: "What is the output of this Python list slicing expression?",
    codeSnippet: "nums = [10, 20, 30, 40, 50]\nprint(nums[1:4:2])",
    options: ["[20, 40]", "[20, 30, 40]", "[10, 30, 50]", "[30, 50]"],
    correctAnswer: 0,
    explanation:
      "Slicing `[1:4:2]` starts at index 1 (20), stops before index 4, and steps by 2, yielding `[20, 40]`.",
  },
  {
    skill: "Python",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "Why are mutable default arguments like `def add(item, arr=[]):` risky in Python?",
    options: [
      "The default list is created once at function definition time and shared across calls.",
      "Python forbids lists as default arguments with a SyntaxError.",
      "Default lists are automatically converted into tuples.",
      "They cause an infinite recursion loop.",
    ],
    correctAnswer: 0,
    explanation:
      "Default argument expressions are evaluated once when `def` executes, so mutating `arr` persists across subsequent calls. Use `arr=None` instead.",
  },
  // Java
  {
    skill: "Java",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "In Java, what happens when two unequal objects return the same `hashCode()` in a `HashMap`?",
    options: [
      "A hash collision occurs; both entries are stored in the same bucket and distinguished using `equals()`.",
      "The `HashMap` throws a `DuplicateKeyException`.",
      "The second object silently overwrites the first without calling `equals()`.",
      "Java refuses to compile the class.",
    ],
    correctAnswer: 0,
    explanation:
      "`HashMap` uses `hashCode()` to locate the bucket and `equals()` to resolve collisions within that bucket (linked list / balanced tree in Java 8+).",
  },
  // C++
  {
    skill: "C++",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "What is the primary purpose of `std::unique_ptr` in modern C++?",
    options: [
      "RAII-based exclusive ownership of a dynamically allocated object that is automatically freed when out of scope.",
      "Allowing multiple pointers to share and reference-count the same heap object.",
      "Allocating memory on the stack instead of the heap.",
      "Disabling destructors for performance optimization.",
    ],
    correctAnswer: 0,
    explanation:
      "`std::unique_ptr` enforces single ownership via move semantics and prevents memory leaks by deleting the resource when the pointer goes out of scope.",
  },
  // React
  {
    skill: "React",
    kind: "TECHNICAL",
    difficulty: "EASY",
    prompt: "Why should list items in React use a stable unique `key` prop instead of the array index?",
    options: [
      "Stable keys let React accurately track item identity across insertions, deletions, and reorders.",
      "React crashes whenever an array index is passed as a key.",
      "Using array indices disables CSS styling on child elements.",
      "Keys are sent automatically to the backend database.",
    ],
    correctAnswer: 0,
    explanation:
      "Index keys break component state and DOM reconciliation when items are reordered, inserted, or deleted.",
  },
  {
    skill: "React",
    kind: "CODING",
    difficulty: "MEDIUM",
    prompt: "What happens if `useEffect` updates state unconditionally without a dependency array?",
    codeSnippet: "useEffect(() => { setCount(count + 1); });",
    options: [
      "It runs only once on mount.",
      "It triggers an infinite render loop.",
      "React ignores `setCount` inside `useEffect`.",
      "It runs only when the component unmounts.",
    ],
    correctAnswer: 1,
    explanation:
      "Without a dependency array, `useEffect` runs after every render; updating state triggers another render, creating an infinite loop.",
  },
  // Next.js
  {
    skill: "Next.js",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "In Next.js App Router, what is the default rendering behavior of components inside `app/`?",
    options: [
      "They are React Server Components by default unless marked with `'use client'`.",
      "They are Client Components by default.",
      "They only execute in the browser using HashRouter.",
      "They cannot fetch data from PostgreSQL directly.",
    ],
    correctAnswer: 0,
    explanation:
      "App Router components default to Server Components, keeping server-only logic (DB queries, secrets) off the client bundle unless `'use client'` is specified.",
  },
  // Node.js / Express
  {
    skill: "Node.js",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "Why should CPU-intensive synchronous loops be avoided on the main Node.js thread?",
    options: [
      "They block the single-threaded event loop, stalling all concurrent incoming requests.",
      "Node.js cannot execute arithmetic inside loops.",
      "The V8 engine automatically kills any loop over 100 iterations.",
      "Synchronous loops bypass HTTPS encryption.",
    ],
    correctAnswer: 0,
    explanation:
      "Node.js handles concurrent I/O via a single-threaded event loop; heavy CPU work blocks that loop unless offloaded to Worker Threads or background queues.",
  },
  {
    skill: "Express",
    kind: "CODING",
    difficulty: "EASY",
    prompt: "In an Express middleware `(req, res, next) => { ... }`, what happens if you forget to call `next()` and do not send a response?",
    options: [
      "Express automatically forwards to the next route after 100ms.",
      "The client request hangs until it times out.",
      "Express throws a compile-time error.",
      "The server returns HTTP 204 automatically.",
    ],
    correctAnswer: 1,
    explanation:
      "Every Express middleware must either terminate the request-response cycle (e.g., `res.json()`) or pass control via `next()`.",
  },
  // SQL / PostgreSQL / Prisma
  {
    skill: "PostgreSQL",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "What is the key difference between `WHERE` and `HAVING` in SQL?",
    options: [
      "`WHERE` filters individual rows before grouping, whereas `HAVING` filters grouped aggregates after `GROUP BY`.",
      "`HAVING` can only be used without `GROUP BY`.",
      "`WHERE` filters aggregate functions like `COUNT(*)`, while `HAVING` cannot.",
      "They are completely interchangeable in PostgreSQL.",
    ],
    correctAnswer: 0,
    explanation:
      "`WHERE` filters raw rows before aggregation; `HAVING` filters groups formed by `GROUP BY` using aggregate conditions.",
  },
  {
    skill: "SQL",
    kind: "CODING",
    difficulty: "EASY",
    prompt: "Which SQL join returns all rows from the left table and matching rows from the right table (or NULL if no match)?",
    options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "NATURAL INNER JOIN"],
    correctAnswer: 1,
    explanation:
      "`LEFT JOIN` (LEFT OUTER JOIN) preserves every row from the left table and fills unmatched right-table columns with NULL.",
  },
  {
    skill: "Prisma",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "Why should you avoid running `prisma db push --force-reset` on a database with existing production data?",
    options: [
      "`--force-reset` drops and recreates the database/schema, wiping all existing rows.",
      "It only updates TypeScript types and ignores the database.",
      "It makes all queries read-only.",
      "It disables foreign key constraints permanently.",
    ],
    correctAnswer: 0,
    explanation:
      "`--force-reset` destroys existing tables and data; safe additive syncs or versioned migrations should be used instead.",
  },
  // Git / Docker / Linux / AWS
  {
    skill: "Git",
    kind: "TECHNICAL",
    difficulty: "EASY",
    prompt: "What is the difference between `git fetch` and `git pull`?",
    options: [
      "`git fetch` downloads remote changes without merging them into your working branch, while `git pull` fetches and integrates (merges/rebases) them.",
      "`git pull` only downloads tags.",
      "`git fetch` deletes local uncommitted changes.",
      "There is no difference between them.",
    ],
    correctAnswer: 0,
    explanation:
      "`git fetch` safely updates remote-tracking branches so you can inspect changes before merging; `git pull` performs fetch + merge/rebase immediately.",
  },
  {
    skill: "Docker",
    kind: "TECHNICAL",
    difficulty: "MEDIUM",
    prompt: "What is the primary benefit of multi-stage builds in a `Dockerfile`?",
    options: [
      "They keep build tools and intermediate artifacts out of the final runtime image, reducing image size and attack surface.",
      "They automatically deploy containers to Kubernetes.",
      "They allow a single container to run multiple operating system kernels.",
      "They replace `.gitignore` files.",
    ],
    correctAnswer: 0,
    explanation:
      "Multi-stage builds compile in a builder stage and copy only the minimal compiled output into a slim runtime image.",
  },
  // DSA / OOPs / System Design / DBMS
  {
    skill: "Data Structures & Algorithms",
    kind: "CODING",
    difficulty: "MEDIUM",
    prompt: "What is the worst-case time complexity of searching for a key in a balanced Binary Search Tree vs. a Hash Table?",
    options: [
      "Balanced BST: O(log n), Hash Table: O(n) worst-case (O(1) average).",
      "Balanced BST: O(1), Hash Table: O(log n).",
      "Both are strictly O(1) in all cases.",
      "Balanced BST: O(n^2), Hash Table: O(log n).",
    ],
    correctAnswer: 0,
    explanation:
      "A balanced BST (like AVL/Red-Black) guarantees O(log n) worst-case lookup, whereas a hash table averages O(1) but can degrade to O(n) under severe collisions.",
  },
  {
    skill: "Object-Oriented Programming",
    kind: "TECHNICAL",
    difficulty: "EASY",
    prompt: "Which SOLID principle states that classes should be open for extension but closed for modification?",
    options: [
      "Single Responsibility Principle",
      "Open-Closed Principle",
      "Interface Segregation Principle",
      "Dependency Inversion Principle",
    ],
    correctAnswer: 1,
    explanation:
      "The Open-Closed Principle (OCP) encourages extending behavior via abstractions/polymorphism rather than modifying stable existing code.",
  },
  {
    skill: "System Design",
    kind: "TECHNICAL",
    difficulty: "HARD",
    prompt: "Why do distributed caches like Redis often use Consistent Hashing across shards?",
    options: [
      "Adding or removing a cache node remaps only ~1/N of keys instead of invalidating nearly the entire cache.",
      "It encrypts every key with SHA-256 automatically.",
      "It removes the need for TTL expiration.",
      "It guarantees zero network latency between regions.",
    ],
    correctAnswer: 0,
    explanation:
      "Modulo hashing (`hash(k) % N`) reshuffles almost all keys when `N` changes, whereas consistent hashing minimizes key movement during scaling.",
  },
];

function matchSkillToBank(
  selectedSkills: string[],
  difficulty: AssessmentDifficulty | "ALL"
): ResumeAssessmentQuestion[] {
  const lowerSelected = selectedSkills.map((s) => s.toLowerCase());
  const matched: ResumeAssessmentQuestion[] = [];

  for (let i = 0; i < SKILL_QUESTION_BANK.length; i++) {
    const item = SKILL_QUESTION_BANK[i];
    if (difficulty !== "ALL" && item.difficulty !== difficulty) continue;

    const itemSkillLower = item.skill.toLowerCase();
    const isMatch = lowerSelected.some(
      (sel) =>
        sel === itemSkillLower ||
        sel.includes(itemSkillLower) ||
        itemSkillLower.includes(sel) ||
        (sel === "dsa" && itemSkillLower.includes("data structures")) ||
        (sel === "oops" && itemSkillLower.includes("object-oriented"))
    );

    if (isMatch) {
      matched.push({
        id: `rs-bank-${i + 1}`,
        ...item,
      });
    }
  }

  return matched;
}

/**
 * Generates fallback skill & project questions for any selected skills not covered
 * by the curated bank, ensuring every selected skill/project can be tested.
 */
function buildProjectAndFallbackQuestions(
  selectedSkills: string[],
  projects: ExtractedResumeProfile["projects"],
  difficulty: AssessmentDifficulty | "ALL",
  alreadyCoveredSkills: Set<string>
): ResumeAssessmentQuestion[] {
  const generated: ResumeAssessmentQuestion[] = [];
  const diff: AssessmentDifficulty = difficulty === "ALL" ? "MEDIUM" : difficulty;

  // 1. Project-related interview questions tied to actual resume projects
  projects.slice(0, 2).forEach((proj, idx) => {
    const stackText = proj.techStack || selectedSkills.slice(0, 3).join(", ") || "your chosen stack";
    generated.push({
      id: `rs-proj-${idx + 1}`,
      skill: proj.title,
      kind: "PROJECT_INTERVIEW",
      difficulty: diff,
      projectTitle: proj.title,
      prompt: `For your resume project "${proj.title}" (using ${stackText}), an interviewer asks: "How would you prove your backend/data layer handles invalid input, failures, and concurrent users reliably?" Which response is strongest?`,
      options: [
        "Explain schema validation at API boundaries, parameterized DB queries/transactions, structured error handling, and automated integration tests for edge cases.",
        "State that frontend form validation alone is sufficient so backend checks are unnecessary.",
        "Say you relied only on manual happy-path clicks and did not test error or concurrency cases.",
        "Explain that you disabled error handling so exceptions crash silently.",
      ],
      correctAnswer: 0,
      explanation:
        `Strong project defense for "${proj.title}" demonstrates defense-in-depth: input validation, safe DB transactions, explicit error codes, and edge-case testing rather than relying solely on UI checks.`,
    });
  });

  // 2. General practical engineering checks for uncovered skills
  for (const skill of selectedSkills) {
    if (alreadyCoveredSkills.has(skill.toLowerCase())) continue;
    if (generated.length >= 6) break;

    generated.push({
      id: `rs-skill-${skill.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      skill,
      kind: "MCQ",
      difficulty: diff,
      prompt: `You listed "${skill}" on your resume. When debugging a production issue involving ${skill}, what is the most reliable engineering workflow?`,
      options: [
        "Reproduce the failure with minimal inputs, inspect logs/stack traces, verify version/environment config, and add a regression test after fixing.",
        "Immediately rewrite the entire module from scratch without checking logs or reproduction steps.",
        "Hide the error with an empty try/catch block so users do not see an alert.",
        "Claim the skill is verified simply because it appears in your resume skills list.",
      ],
      correctAnswer: 0,
      explanation:
        `Listing ${skill} on a resume requires practical debugging discipline: reproduce deterministically, isolate root cause via telemetry/logs, and lock in the fix with tests.`,
    });
    alreadyCoveredSkills.add(skill.toLowerCase());
  }

  return generated;
}

/**
 * Generates personalized Resume Skill Assessment questions.
 * Uses Gemini when GEMINI_API_KEY is configured, with clean fallback to the deterministic
 * skill & project assessment engine.
 */
export async function generateResumeAssessment(params: {
  profile: ExtractedResumeProfile;
  selectedSkills: string[];
  difficulty: AssessmentDifficulty | "ALL";
  maxQuestions?: number;
}): Promise<{
  questions: ResumeAssessmentQuestion[];
  generationMode: "AI_GEMINI" | "RUBRIC_FALLBACK";
  aiConfigured: boolean;
}> {
  const { profile, selectedSkills, difficulty, maxQuestions = 8 } = params;
  const effectiveSkills =
    selectedSkills.length > 0 ? selectedSkills : profile.allSkills.slice(0, 6);

  const apiKey = process.env.GEMINI_API_KEY;
  const aiConfigured = Boolean(apiKey && apiKey.trim().length > 0);

  // Try Gemini generation when API key is configured
  if (aiConfigured && apiKey) {
    try {
      const prompt = `Generate ${Math.min(maxQuestions, 8)} technical interview & coding assessment MCQs tailored to this candidate's resume.
Selected Skills: ${effectiveSkills.join(", ")}
Projects: ${profile.projects.map((p) => `${p.title} (${p.techStack})`).join("; ") || "None"}
Difficulty Filter: ${difficulty}

Rules:
- Return ONLY valid JSON array of objects with keys: skill, kind ("MCQ"|"TECHNICAL"|"CODING"|"PROJECT_INTERVIEW"), difficulty ("EASY"|"MEDIUM"|"HARD"), prompt, options (array of 4 strings), correctAnswer (0-3 integer), explanation.
- Do not fabricate fake experience; test real understanding of the claimed skills and projects.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText: string = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const jsonMatch = rawText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length >= 3) {
            const cleaned: ResumeAssessmentQuestion[] = parsed
              .filter(
                (q) =>
                  q &&
                  typeof q.prompt === "string" &&
                  Array.isArray(q.options) &&
                  q.options.length === 4 &&
                  typeof q.correctAnswer === "number" &&
                  q.correctAnswer >= 0 &&
                  q.correctAnswer <= 3
              )
              .slice(0, maxQuestions)
              .map((q, idx) => ({
                id: `rs-ai-${idx + 1}`,
                skill: String(q.skill || effectiveSkills[0] || "General"),
                kind: (["MCQ", "TECHNICAL", "CODING", "PROJECT_INTERVIEW"].includes(q.kind)
                  ? q.kind
                  : "TECHNICAL") as AssessmentQuestionKind,
                difficulty: (["EASY", "MEDIUM", "HARD"].includes(q.difficulty)
                  ? q.difficulty
                  : "MEDIUM") as AssessmentDifficulty,
                prompt: q.prompt,
                options: q.options.map(String),
                correctAnswer: q.correctAnswer,
                explanation: String(q.explanation || "Verified technical concept."),
              }));

            if (cleaned.length >= 3) {
              return { questions: cleaned, generationMode: "AI_GEMINI", aiConfigured: true };
            }
          }
        }
      }
    } catch {
      // Fall through cleanly to deterministic engine
    }
  }

  // Deterministic fallback engine
  const bankMatches = matchSkillToBank(effectiveSkills, difficulty);
  const covered = new Set(bankMatches.map((q) => q.skill.toLowerCase()));
  const projectAndFallback = buildProjectAndFallbackQuestions(
    effectiveSkills,
    profile.projects,
    difficulty,
    covered
  );

  // If difficulty filter was strict and yielded < 4 questions, broaden remaining slots from bank
  let combined = [...bankMatches, ...projectAndFallback];
  if (combined.length < 4 && difficulty !== "ALL") {
    const broader = matchSkillToBank(effectiveSkills, "ALL").filter(
      (b) => !combined.some((c) => c.id === b.id)
    );
    combined = [...combined, ...broader];
  }

  return {
    questions: combined.slice(0, maxQuestions),
    generationMode: "RUBRIC_FALLBACK",
    aiConfigured,
  };
}

/**
 * Evaluates submitted answers deterministically (never assumes a skill is verified
 * merely because it appears in the resume).
 */
export function evaluateResumeAssessment(params: {
  questions: ResumeAssessmentQuestion[];
  answers: Record<string, number>;
  aiConfigured: boolean;
}): ResumeAssessmentEvaluation {
  const { questions, answers, aiConfigured } = params;

  const skillBuckets = new Map<string, { attempted: number; correct: number }>();
  const questionFeedback: ResumeAssessmentEvaluation["questionFeedback"] = [];
  let correctCount = 0;

  for (const q of questions) {
    const selected = typeof answers[q.id] === "number" ? answers[q.id] : -1;
    const isCorrect = selected === q.correctAnswer;
    if (isCorrect) correctCount += 1;

    const bucket = skillBuckets.get(q.skill) || { attempted: 0, correct: 0 };
    bucket.attempted += 1;
    if (isCorrect) bucket.correct += 1;
    skillBuckets.set(q.skill, bucket);

    questionFeedback.push({
      questionId: q.id,
      skill: q.skill,
      kind: q.kind,
      difficulty: q.difficulty,
      isCorrect,
      selectedAnswer: selected,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      feedback: isCorrect
        ? `Demonstrated accurate understanding of ${q.skill} on this question.`
        : selected === -1
        ? `No answer submitted for this ${q.skill} question. Review the explanation carefully.`
        : `Incorrect answer for ${q.skill}. Review the underlying concept before claiming proficiency in interviews.`,
    });
  }

  const totalQuestions = questions.length;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const skillBreakdown: SkillPerformanceBreakdown[] = [];
  const strongSkills: string[] = [];
  const improvementSkills: string[] = [];
  const weakSkills: string[] = [];

  for (const [skill, stat] of skillBuckets.entries()) {
    const skillAcc = stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;
    const status: SkillPerformanceBreakdown["status"] =
      skillAcc >= 75 ? "STRONG" : skillAcc >= 50 ? "NEEDS_IMPROVEMENT" : "WEAK";

    skillBreakdown.push({
      skill,
      attempted: stat.attempted,
      correct: stat.correct,
      accuracy: skillAcc,
      status,
    });

    if (status === "STRONG") strongSkills.push(skill);
    else if (status === "NEEDS_IMPROVEMENT") improvementSkills.push(skill);
    else weakSkills.push(skill);
  }

  const recommendations: string[] = [];
  if (weakSkills.length > 0) {
    recommendations.push(
      `Prioritize fundamentals and hands-on practice for: ${weakSkills.join(", ")}. Avoid listing unpracticed topics as primary strengths until you can explain them clearly.`
    );
  }
  if (improvementSkills.length > 0) {
    recommendations.push(
      `Deepen edge-case and debugging fluency in: ${improvementSkills.join(", ")}.`
    );
  }
  if (strongSkills.length > 0) {
    recommendations.push(
      `Strong performance in ${strongSkills.join(", ")} — prepare 2-minute architecture & trade-off stories around these skills for technical interviews.`
    );
  }
  if (!aiConfigured) {
    recommendations.push(
      "Note: Evaluation used SkillForge's deterministic technical rubric (GEMINI_API_KEY is not configured in this environment)."
    );
  }

  return {
    score: accuracy,
    accuracy,
    correctCount,
    totalQuestions,
    evaluationMode: "RUBRIC_FALLBACK",
    aiConfigured,
    strongSkills,
    improvementSkills,
    weakSkills,
    skillBreakdown,
    questionFeedback,
    recommendations,
  };
}
