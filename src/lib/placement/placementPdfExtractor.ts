import { PlacementCategoryKey, QuestionDifficulty } from "./placementTypes";
import { PLACEMENT_QUESTIONS } from "./placementData";

export interface PdfPageInput {
  pageNumber: number;
  text: string;
  usedOcr: boolean;
  ocrConfidence: number | null;
  hasDiagram: boolean;
  ocrError?: string | null;
}

export interface ExtractedPdfQuestion {
  company: string;
  companyMatch: "EXACT" | "CONFIDENT" | "UNCERTAIN";
  isUncertain: boolean;
  pageNumber: number;
  title: string;
  description: string;
  type: "MCQ" | "CODE";
  options: string[];
  correctAnswer: number | null;
  hasVerifiedAnswer: boolean;
  explanation: string | null;
  categoryId: PlacementCategoryKey;
  subtopic: string;
  difficulty: QuestionDifficulty;
  role: string | null;
  round: string | null;
  ocrConfidence: number | null;
  hasDiagram: boolean;
  needsManualReview: boolean;
  reviewNotes: string | null;
  rawSnippet: string;
}

const DIAGRAM_KEYWORDS_RE =
  /\b(refer to (the )?(figure|diagram|graph|chart|image|table)|shown (below|above|in the figure)|given (figure|diagram|graph|pie chart|bar graph)|fig\.\s*\d+)\b/i;

const CODE_HINT_RE =
  /(#include\s*<|int\s+main\s*\(|public\s+static\s+void\s+main|def\s+[a-zA-Z_]\w*\s*\(|function\s+[a-zA-Z_]\w*\s*\(|printf\s*\(|cout\s*<<|System\.out\.print|console\.log\s*\()/;

/**
 * Classifies a page's company override.
 * Rule: In Tata Elxsi PDFs, Page 13 or any page labelled "TCS Pattern 2" / "TCS Pattern"
 * MUST be classified separately as "TCS", never "Tata Elxsi".
 */
export function resolvePageCompany(
  selectedCompany: string,
  pageNumber: number,
  pageText: string
): { company: string; companyMatch: "EXACT" | "CONFIDENT"; overrideNote: string | null } {
  const isTataElxsi = selectedCompany.trim().toLowerCase() === "tata elxsi";
  const hasTcsPattern = /tcs\s*pattern(\s*2)?/i.test(pageText);

  if ((isTataElxsi && pageNumber === 13) || hasTcsPattern) {
    return {
      company: "TCS",
      companyMatch: "EXACT",
      overrideNote:
        pageNumber === 13 || hasTcsPattern
          ? `Classified as TCS (Page ${pageNumber} / TCS Pattern 2 rule).`
          : null,
    };
  }

  return {
    company: selectedCompany.trim(),
    companyMatch: "CONFIDENT",
    overrideNote: null,
  };
}

function classifyCategoryAndSubtopic(text: string, type: "MCQ" | "CODE"): {
  categoryId: PlacementCategoryKey;
  subtopic: string;
} {
  const lower = text.toLowerCase();

  if (type === "CODE" || /\b(time complexity|linked list|binary tree|stack|queue|graph|array|sorting|recursion|dynamic programming)\b/.test(lower)) {
    return { categoryId: "dsa-coding", subtopic: "arrays-algorithms" };
  }
  if (/\b(sql|database|dbms|normalization|operating system|deadlock|thread|pointer|polymorphism|inheritance|oops|tcp|http|compiler)\b/.test(lower)) {
    return { categoryId: "technical-fundamentals", subtopic: "core-cs" };
  }
  if (/\b(syllogism|blood relation|seating|direction|coding-decoding|series|missing number|clock|calendar|statement.*conclusion)\b/.test(lower)) {
    return { categoryId: "logical-reasoning", subtopic: "analytical-reasoning" };
  }
  if (/\b(synonym|antonym|grammar|sentence|passage|comprehension|fill in the blank|idiom|error spotting|para jumble)\b/.test(lower)) {
    return { categoryId: "verbal-ability", subtopic: "grammar-comprehension" };
  }
  if (/\b(tell me about yourself|why do you want|strength|weakness|relocate|team conflict|hr)\b/.test(lower)) {
    return { categoryId: "hr-interview", subtopic: "behavioral-hr" };
  }

  return { categoryId: "quantitative-aptitude", subtopic: "general-aptitude" };
}

function inferDifficulty(text: string, type: "MCQ" | "CODE"): QuestionDifficulty {
  if (type === "CODE" && text.length > 350) return "HARD";
  if (/\b(probability|permutation|combination|logarithm|deadlock|dynamic programming|complexity)\b/i.test(text)) {
    return "MEDIUM";
  }
  if (text.length > 450) return "HARD";
  return "MEDIUM";
}

function parseOptionsFromBlock(block: string): {
  stem: string;
  options: string[];
  answerIndex: number | null;
  explanation: string | null;
} {
  // Extract explicit Answer line if present (never invent!)
  let answerIndex: number | null = null;
  let explanation: string | null = null;
  let cleanedBlock = block;

  const ansMatch = block.match(
    /(?:^|\n)\s*(?:Ans(?:wer)?|Correct\s*Answer)\s*[:\-]\s*\(?([A-Fa-f]|[1-6])\)?(?:\s*[-.)]?\s*(.*))?/i
  );
  if (ansMatch) {
    const token = ansMatch[1].toUpperCase();
    if (token >= "A" && token <= "F") {
      answerIndex = token.charCodeAt(0) - "A".charCodeAt(0);
    } else {
      const num = parseInt(token, 10);
      if (num >= 1 && num <= 6) answerIndex = num - 1;
    }
    cleanedBlock = cleanedBlock.replace(ansMatch[0], "").trim();
  }

  const expMatch = cleanedBlock.match(/(?:^|\n)\s*(?:Explanation|Solution)\s*[:\-]\s*([\s\S]+)$/i);
  if (expMatch) {
    const expText = expMatch[1].trim();
    if (expText.length >= 5) {
      explanation = expText;
    }
    cleanedBlock = cleanedBlock.replace(expMatch[0], "").trim();
  }

  // Match options like: A) ..., (A) ..., A. ..., a) ..., 1) ... (supports 4 or more options!)
  const optionLineRe = /(?:^|\n)\s*(?:\(?([A-Fa-f])\)|([A-Fa-f])[.)])\s+([^\n]+)/g;
  const options: string[] = [];
  let firstOptionIdx = -1;
  let m: RegExpExecArray | null;

  while ((m = optionLineRe.exec(cleanedBlock)) !== null) {
    if (firstOptionIdx === -1) firstOptionIdx = m.index;
    const optText = (m[3] || "").trim();
    if (optText) options.push(optText);
  }

  // Also check inline options like "A) foo  B) bar  C) baz  D) qux"
  if (options.length < 2) {
    const inlineRe = /\(?([A-Fa-f])[.)]\s+([^A-Fa-f\n]+?)(?=\s+\(?[A-Fa-f][.)]\s+|$)/g;
    const inlineOpts: string[] = [];
    let inlineFirst = -1;
    let im: RegExpExecArray | null;
    while ((im = inlineRe.exec(cleanedBlock)) !== null) {
      if (inlineFirst === -1) inlineFirst = im.index;
      if (im[2].trim()) inlineOpts.push(im[2].trim());
    }
    if (inlineOpts.length >= 2) {
      options.splice(0, options.length, ...inlineOpts);
      firstOptionIdx = inlineFirst;
    }
  }

  const stem =
    firstOptionIdx > 0
      ? cleanedBlock.slice(0, firstOptionIdx).trim()
      : cleanedBlock.trim();

  if (answerIndex !== null && (answerIndex < 0 || answerIndex >= options.length)) {
    answerIndex = null;
  }

  return { stem, options, answerIndex, explanation };
}

/**
 * Splits multi-page PDF text into individual question candidates while preserving
 * page numbers, code snippets, options, and Tata Elxsi Page 13 -> TCS Pattern 2 separation.
 */
export function extractQuestionsFromPdfPages(params: {
  pages: PdfPageInput[];
  selectedCompany: string;
  fileName: string;
}): ExtractedPdfQuestion[] {
  const { pages, selectedCompany, fileName } = params;
  const extracted: ExtractedPdfQuestion[] = [];

  for (const page of pages) {
    const rawText = (page.text || "").replace(/\r\n/g, "\n").trim();

    const { company, companyMatch, overrideNote } = resolvePageCompany(
      selectedCompany,
      page.pageNumber,
      rawText
    );

    // Never silently discard a page with empty text or OCR failure
    if (!rawText) {
      const reason = page.ocrError
        ? `OCR failed on page ${page.pageNumber}: ${page.ocrError}. Manual transcription required.`
        : page.hasDiagram
        ? `Page ${page.pageNumber} contains a diagram/image without readable text — requires manual transcription.`
        : `Page ${page.pageNumber} yielded no extractable text (scanned/image page) — requires manual review.`;

      extracted.push({
        company,
        companyMatch: "UNCERTAIN",
        isUncertain: true,
        pageNumber: page.pageNumber,
        title: `${company} — ${fileName} (Page ${page.pageNumber} Needs Review)`,
        description: `[Page ${page.pageNumber} from ${fileName}] ${reason}`,
        type: "MCQ",
        options: [],
        correctAnswer: null,
        hasVerifiedAnswer: false,
        explanation: null,
        categoryId: "quantitative-aptitude",
        subtopic: page.hasDiagram ? "diagram-manual-review" : "ocr-manual-review",
        difficulty: "MEDIUM",
        role: null,
        round: "Online Assessment",
        ocrConfidence: page.ocrConfidence,
        hasDiagram: page.hasDiagram || true,
        needsManualReview: true,
        reviewNotes: overrideNote ? `${overrideNote} | ${reason}` : reason,
        rawSnippet: "",
      });
      continue;
    }

    // Split page text by question markers: Q1., Q.1, 1., 1), Question 1
    const splitRe = /(?:^|\n)\s*(?=(?:Q(?:uestion)?\.?\s*\d+|\d{1,3}[.)])\s+)/gi;
    const rawBlocks = rawText
      .split(splitRe)
      .map((b) => b.trim())
      .filter((b) => b.length >= 12)
      .filter((b) => {
        // Skip standalone section/pattern headers like "TCS Pattern 2", "Section A", etc.
        const isHeaderOnly =
          b.length < 45 &&
          !b.includes("?") &&
          !/^(?:Q(?:uestion)?\.?\s*\d+|\d{1,3}[.)])\s+/i.test(b) &&
          /^(tcs\s*pattern|section|part|aptitude|logical|verbal|coding|technical)/i.test(b);
        return !isHeaderOnly;
      });

    const blocksToParse = rawBlocks.length > 0 ? rawBlocks : rawText ? [rawText] : [];

    for (let idx = 0; idx < blocksToParse.length; idx++) {
      const block = blocksToParse[idx];
      // Strip leading "Q1." / "1." only for title creation, keep wording intact in description
      const { stem, options, answerIndex, explanation } = parseOptionsFromBlock(block);
      if (stem.length < 10 && !page.hasDiagram) continue;

      const isCode = CODE_HINT_RE.test(block);
      const qType: "MCQ" | "CODE" = isCode && options.length < 2 ? "CODE" : "MCQ";
      const { categoryId, subtopic } = classifyCategoryAndSubtopic(stem, qType);
      const difficulty = inferDifficulty(stem, qType);

      const hasDiagram = page.hasDiagram || DIAGRAM_KEYWORDS_RE.test(block);
      const lowOcr = page.ocrConfidence !== null && page.ocrConfidence < 70;
      const missingAnswer = answerIndex === null;
      const incompleteOptions = qType === "MCQ" && options.length < 4;

      const notes: string[] = [];
      if (overrideNote) notes.push(overrideNote);
      if (lowOcr) {
        notes.push(`Low OCR confidence (${Math.round(page.ocrConfidence!)}%) — verify text.`);
      }
      if (hasDiagram) {
        notes.push("Page/question references a diagram or image — manual verification needed.");
      }
      if (missingAnswer) {
        notes.push("No verified answer key found in PDF — admin must verify before publishing.");
      }
      if (incompleteOptions) {
        notes.push(`Extracted ${options.length} options — verify options before publishing.`);
      }

      const firstLine = stem.split("\n")[0].replace(/^(?:Q(?:uestion)?\.?\s*\d+|\d{1,3}[.)])\s*/i, "").trim();
      const title =
        firstLine.length > 85
          ? `${firstLine.slice(0, 82)}...`
          : firstLine || `${company} Page ${page.pageNumber} Question ${idx + 1}`;

      extracted.push({
        company,
        companyMatch,
        isUncertain: lowOcr,
        pageNumber: page.pageNumber,
        title,
        description: stem,
        type: qType,
        options,
        correctAnswer: answerIndex,
        hasVerifiedAnswer: answerIndex !== null,
        explanation,
        categoryId,
        subtopic,
        difficulty,
        role: company === "TCS" && overrideNote ? "TCS Pattern 2" : null,
        round: qType === "CODE" ? "Coding Assessment" : "Online Assessment",
        ocrConfidence: page.ocrConfidence,
        hasDiagram,
        needsManualReview: lowOcr || hasDiagram || missingAnswer || incompleteOptions,
        reviewNotes: notes.length > 0 ? notes.join(" | ") : null,
        rawSnippet: block.slice(0, 1500),
      });
    }

    // If a page is purely a diagram/scanned image with no extractable text, flag a manual review placeholder
    if (extracted.filter((e) => e.pageNumber === page.pageNumber).length === 0 && page.hasDiagram) {
      extracted.push({
        company,
        companyMatch: "UNCERTAIN",
        isUncertain: true,
        pageNumber: page.pageNumber,
        title: `${company} — ${fileName} (Page ${page.pageNumber} Diagram / Image)`,
        description: `[Scanned/Diagram Page ${page.pageNumber} from ${fileName}] Manual transcription required.`,
        type: "MCQ",
        options: [],
        correctAnswer: null,
        hasVerifiedAnswer: false,
        explanation: null,
        categoryId: "quantitative-aptitude",
        subtopic: "diagram-manual-review",
        difficulty: "MEDIUM",
        role: null,
        round: "Online Assessment",
        ocrConfidence: page.ocrConfidence,
        hasDiagram: true,
        needsManualReview: true,
        reviewNotes: "Page contains diagram/image without readable text — requires manual transcription.",
        rawSnippet: "",
      });
    }
  }

  return extracted;
}

/**
 * Token-based Jaccard similarity for duplicate detection against existing questions.
 */
export function computeTextSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );

  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function findDuplicateCandidate(
  candidateText: string,
  existingCorpus: Array<{ id: string; title: string; description: string }>
): { isDuplicate: boolean; duplicateOfId: string | null; duplicateOfTitle: string | null; similarityScore: number } {
  let bestScore = 0;
  let bestMatch: { id: string; title: string } | null = null;

  for (const item of existingCorpus) {
    const score = Math.max(
      computeTextSimilarity(candidateText, item.description),
      computeTextSimilarity(candidateText, `${item.title} ${item.description}`)
    );
    if (score > bestScore) {
      bestScore = score;
      bestMatch = { id: item.id, title: item.title };
    }
  }

  // Fallback check against static PLACEMENT_QUESTIONS if corpus didn't include them
  if (bestScore < 0.72) {
    for (const q of PLACEMENT_QUESTIONS) {
      const score = Math.max(
        computeTextSimilarity(candidateText, q.description),
        computeTextSimilarity(candidateText, `${q.title} ${q.description}`)
      );
      if (score > bestScore) {
        bestScore = score;
        bestMatch = { id: q.id, title: q.title };
      }
    }
  }

  const isDuplicate = bestScore >= 0.72;
  return {
    isDuplicate,
    duplicateOfId: isDuplicate && bestMatch ? bestMatch.id : null,
    duplicateOfTitle: isDuplicate && bestMatch ? bestMatch.title : null,
    similarityScore: Math.round(bestScore * 100) / 100,
  };
}
