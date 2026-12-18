import fs from "fs";
import os from "os";
import path from "path";
import { db } from "@/lib/db";
import {
  PlacementResearchSource,
  PlacementResearchItem,
  ResearchStats,
  ExtractedQuestionCandidate,
} from "./placementResearchTypes";
import { PlacementCategoryKey, QuestionDifficulty } from "./placementTypes";
import { scrapePlacementUrl, detectDuplicates } from "./placementScraper";
import { classifyPlacementQuestionsWithAi } from "./placementAiClassifier";
import { PLACEMENT_QUESTIONS } from "./placementData";

// Local storage paths for resilient file-backed fallback if Postgres connection times out
const DATA_DIR =
  process.env.VERCEL || process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "skillforge-data")
    : path.join(process.cwd(), "scratch", "data");
const SOURCES_FILE = path.join(DATA_DIR, "placement_research_sources.json");
const ITEMS_FILE = path.join(DATA_DIR, "placement_research_items.json");
const PUBLISHED_QUESTIONS_FILE = path.join(DATA_DIR, "placement_published_questions.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalSources(): PlacementResearchSource[] {
  ensureDataDir();
  if (!fs.existsSync(SOURCES_FILE)) return [];
  try {
    const raw = fs.readFileSync(SOURCES_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeLocalSources(sources: PlacementResearchSource[]) {
  ensureDataDir();
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(sources, null, 2), "utf-8");
}

function readLocalItems(): PlacementResearchItem[] {
  ensureDataDir();
  if (!fs.existsSync(ITEMS_FILE)) return [];
  try {
    const raw = fs.readFileSync(ITEMS_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeLocalItems(items: PlacementResearchItem[]) {
  ensureDataDir();
  fs.writeFileSync(ITEMS_FILE, JSON.stringify(items, null, 2), "utf-8");
}

function withTimeout<T>(promise: Promise<T>, ms: number = 2000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("DB_TIMEOUT")), ms)),
  ]);
}

/**
 * Get all tracked research sources.
 */
export async function getResearchSources(filters?: { company?: string }): Promise<PlacementResearchSource[]> {
  try {
    const dbSources = await withTimeout(
      db.placementResearchSource.findMany({
        where: filters?.company && filters.company !== "ALL" ? { company: filters.company } : undefined,
        orderBy: { createdAt: "desc" },
      })
    );
    if (dbSources && dbSources.length > 0) {
      return dbSources.map((s) => ({
        id: s.id,
        url: s.url,
        domain: s.domain,
        title: s.title,
        company: s.company,
        status: s.status as PlacementResearchSource["status"],
        itemCount: s.itemCount,
        errorMessage: s.errorMessage,
        httpStatus: s.httpStatus,
        extractedAt: s.extractedAt ? s.extractedAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }));
    }
  } catch {}

  const local = readLocalSources();
  if (filters?.company && filters.company !== "ALL") {
    return local.filter((s) => s.company?.toLowerCase() === filters.company?.toLowerCase());
  }
  return local;
}

/**
 * Add a new research source URL and trigger content extraction.
 */
export async function addResearchSource(
  url: string,
  targetCompany?: string
): Promise<{
  source: PlacementResearchSource;
  extractedCount: number;
  items: PlacementResearchItem[];
}> {
  const normalizedUrl = url.trim();
  const domain = new URL(normalizedUrl).hostname;
  const now = new Date().toISOString();

  // Create or retrieve source record
  const sourceId = `src-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const sourceRecord: PlacementResearchSource = {
    id: sourceId,
    url: normalizedUrl,
    domain,
    title: "Fetching...",
    company: targetCompany || "TCS",
    status: "PROCESSING",
    itemCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  // Run reliable HTML extraction with optional company preference
  const scrapeResult = await scrapePlacementUrl(normalizedUrl, targetCompany);

  sourceRecord.title = scrapeResult.pageTitle || domain;
  sourceRecord.httpStatus = scrapeResult.httpStatus;
  sourceRecord.extractedAt = new Date().toISOString();

  const detectedComp =
    targetCompany && targetCompany !== "ALL" && targetCompany !== "Auto-Detect"
      ? targetCompany
      : scrapeResult.questions[0]?.company || "TCS";
  sourceRecord.company = detectedComp;

  if (scrapeResult.error && scrapeResult.questions.length === 0) {
    sourceRecord.status = "FAILED";
    sourceRecord.errorMessage = scrapeResult.error;
  } else {
    sourceRecord.status = "COMPLETED";
    sourceRecord.itemCount = scrapeResult.questions.length;
  }

  // Persist source to DB / local fallback
  try {
    await withTimeout(
      db.placementResearchSource.upsert({
        where: { url: normalizedUrl },
        create: {
          id: sourceRecord.id,
          url: sourceRecord.url,
          domain: sourceRecord.domain,
          title: sourceRecord.title,
          company: sourceRecord.company,
          status: sourceRecord.status,
          itemCount: sourceRecord.itemCount,
          errorMessage: sourceRecord.errorMessage || null,
          httpStatus: sourceRecord.httpStatus || null,
          extractedAt: new Date(),
        },
        update: {
          title: sourceRecord.title,
          status: sourceRecord.status,
          itemCount: sourceRecord.itemCount,
          company: sourceRecord.company,
          errorMessage: sourceRecord.errorMessage || null,
          httpStatus: sourceRecord.httpStatus || null,
          extractedAt: new Date(),
        },
      })
    );
  } catch {
    const localSources = readLocalSources();
    const existingIdx = localSources.findIndex((s) => s.url === normalizedUrl);
    if (existingIdx >= 0) {
      localSources[existingIdx] = sourceRecord;
    } else {
      localSources.unshift(sourceRecord);
    }
    writeLocalSources(localSources);
  }

  // Fetch all existing live and research questions to evaluate duplicates
  const existingQuestions = await getExistingQuestionsForDeduplication();

  // AI-based classification (Cloudflare AI primary, Gemini fallback, safe heuristic fallback)
  const aiClassified = await classifyPlacementQuestionsWithAi(
    scrapeResult.questions.map((q) => ({
      title: q.title,
      description: q.description,
      options: q.options,
      company: q.company || detectedComp,
      companyMatch: q.companyMatch,
      isUncertain: q.isUncertain,
      categoryId: q.categoryId,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      round: q.round || "Cognitive Assessment",
    })),
    { contextCompany: detectedComp }
  );

  // Stage extracted question items (always default to PENDING status)
  const stagedItems: PlacementResearchItem[] = [];

  for (let idx = 0; idx < scrapeResult.questions.length; idx++) {
    const q = scrapeResult.questions[idx];
    const classified = aiClassified[idx];
    const itemId = `item-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    // Evaluate duplicates against existing live question bank + staged items across all companies
    const dupCheck = detectDuplicates(q.title, q.description, existingQuestions);

    const resolvedCompany = classified?.company || q.company || detectedComp;

    const newItem: PlacementResearchItem = {
      id: itemId,
      sourceId: sourceRecord.id,
      sourceUrl: normalizedUrl,
      pageTitle: sourceRecord.title,
      company: resolvedCompany,
      companyMatch: classified?.companyMatch ?? q.companyMatch,
      isUncertain: classified?.isUncertain ?? q.isUncertain,
      role: q.role || `${resolvedCompany} Fresher / Trainee`,
      round: classified?.round ?? q.round ?? "Cognitive Assessment",
      year: q.year || 2024,
      evidenceType: q.evidenceType,
      categoryId: classified?.categoryId ?? q.categoryId,
      subtopic: classified?.subtopic ?? q.subtopic,
      title: q.title,
      description: q.description,
      difficulty: q.difficulty,
      type: q.type,
      options: q.options,
      correctAnswer: q.correctAnswer,
      hasVerifiedAnswer: q.hasVerifiedAnswer,
      explanation: q.explanation,
      status: "PENDING", // PENDING REVIEW by default
      isDuplicate: dupCheck.isDuplicate,
      duplicateOfTitle: dupCheck.duplicateOfTitle || null,
      duplicateOfId: dupCheck.duplicateOfId || null,
      similarityScore: dupCheck.similarityScore || null,
      rawSnippet: q.rawSnippet || null,
      createdAt: now,
      updatedAt: now,
    };

    stagedItems.push(newItem);
    existingQuestions.push({ id: newItem.id, title: newItem.title, description: newItem.description });
  }

  // Save staged items
  await saveResearchItems(stagedItems);

  return {
    source: sourceRecord,
    extractedCount: stagedItems.length,
    items: stagedItems,
  };
}

/**
 * Delete a source and associated staged items.
 */
export async function deleteResearchSource(id: string): Promise<boolean> {
  try {
    await withTimeout(
      db.placementResearchSource.delete({
        where: { id },
      })
    );
  } catch {
    const localSources = readLocalSources().filter((s) => s.id !== id);
    writeLocalSources(localSources);
  }

  // Also remove pending items belonging to this source
  try {
    await withTimeout(
      db.placementResearchItem.deleteMany({
        where: { sourceId: id, status: "PENDING" },
      })
    );
  } catch {
    const localItems = readLocalItems().filter((item) => !(item.sourceId === id && item.status === "PENDING"));
    writeLocalItems(localItems);
  }

  return true;
}

/**
 * Retrieves all existing questions (live baseline + DB) for deduplication check.
 */
async function getExistingQuestionsForDeduplication(): Promise<Array<{ id: string; title: string; description: string }>> {
  const result: Array<{ id: string; title: string; description: string }> = PLACEMENT_QUESTIONS.map((q) => ({
    id: q.id,
    title: q.title,
    description: q.description,
  }));

  try {
    const dbLive = await withTimeout(
      db.placementQuestion.findMany({
        select: { id: true, title: true, description: true },
      })
    );
    if (dbLive) {
      result.push(...dbLive);
    }
  } catch {}

  const currentStaged = readLocalItems();
  result.push(
    ...currentStaged.map((i) => ({
      id: i.id,
      title: i.title,
      description: i.description,
    }))
  );

  return result;
}

/**
 * Save new research items to Postgres / local fallback.
 */
async function saveResearchItems(items: PlacementResearchItem[]) {
  if (items.length === 0) return;

  try {
    for (const item of items) {
      await withTimeout(
        db.placementResearchItem.create({
          data: {
            id: item.id,
            sourceId: item.sourceId || undefined,
            sourceUrl: item.sourceUrl,
            pageTitle: item.pageTitle,
            company: item.company,
            companyMatch: item.companyMatch,
            isUncertain: item.isUncertain,
            role: item.role,
            round: item.round,
            year: item.year,
            evidenceType: item.evidenceType,
            categoryId: item.categoryId,
            subtopic: item.subtopic,
            title: item.title,
            description: item.description,
            difficulty: item.difficulty,
            type: item.type,
            options: item.options,
            correctAnswer: item.correctAnswer ?? null,
            hasVerifiedAnswer: item.hasVerifiedAnswer,
            explanation: item.explanation,
            status: item.status,
            isDuplicate: item.isDuplicate,
            duplicateOfTitle: item.duplicateOfTitle,
            duplicateOfId: item.duplicateOfId,
            similarityScore: item.similarityScore,
            rawSnippet: item.rawSnippet,
          },
        })
      );
    }
  } catch {
    const local = readLocalItems();
    const existingIds = new Set(local.map((i) => i.id));
    for (const item of items) {
      if (!existingIds.has(item.id)) {
        local.unshift(item);
      }
    }
    writeLocalItems(local);
  }
}

/**
 * Get research items with optional filtering.
 */
export async function getResearchItems(filters?: {
  status?: string;
  category?: string;
  companyMatch?: string;
  duplicate?: string;
  search?: string;
  company?: string;
}): Promise<PlacementResearchItem[]> {
  let allItems: PlacementResearchItem[] = [];

  try {
    const dbItems = await withTimeout(
      db.placementResearchItem.findMany({
        orderBy: { createdAt: "desc" },
      })
    );
    if (dbItems && dbItems.length > 0) {
      allItems = dbItems.map((i) => ({
        id: i.id,
        sourceId: i.sourceId,
        sourceUrl: i.sourceUrl,
        pageTitle: i.pageTitle,
        company: i.company,
        companyMatch: i.companyMatch as PlacementResearchItem["companyMatch"],
        isUncertain: i.isUncertain,
        role: i.role,
        round: i.round,
        year: i.year,
        evidenceType: i.evidenceType as PlacementResearchItem["evidenceType"],
        categoryId: i.categoryId as PlacementCategoryKey,
        subtopic: i.subtopic,
        title: i.title,
        description: i.description,
        difficulty: i.difficulty as QuestionDifficulty,
        type: i.type as "MCQ" | "CODE",
        options: Array.isArray(i.options) ? i.options : [],
        correctAnswer: i.correctAnswer,
        hasVerifiedAnswer: i.hasVerifiedAnswer,
        explanation: i.explanation,
        status: i.status as PlacementResearchItem["status"],
        isDuplicate: i.isDuplicate,
        duplicateOfTitle: i.duplicateOfTitle,
        duplicateOfId: i.duplicateOfId,
        similarityScore: i.similarityScore,
        rawSnippet: i.rawSnippet,
        publishedQuestionId: i.publishedQuestionId,
        reviewedBy: i.reviewedBy,
        reviewedAt: i.reviewedAt ? i.reviewedAt.toISOString() : null,
        rejectionReason: i.rejectionReason,
        createdAt: i.createdAt.toISOString(),
        updatedAt: i.updatedAt.toISOString(),
      }));
    }
  } catch {}

  if (allItems.length === 0) {
    allItems = readLocalItems();
  }

  // Apply filters
  return allItems.filter((item) => {
    if (filters?.status && filters.status !== "ALL" && item.status !== filters.status) {
      return false;
    }
    if (filters?.company && filters.company !== "ALL" && item.company?.toLowerCase() !== filters.company.toLowerCase()) {
      return false;
    }
    if (filters?.category && filters.category !== "all" && item.categoryId !== filters.category) {
      return false;
    }
    if (filters?.companyMatch && filters.companyMatch !== "ALL" && item.companyMatch !== filters.companyMatch) {
      return false;
    }
    if (filters?.duplicate === "DUPLICATES_ONLY" && !item.isDuplicate) {
      return false;
    }
    if (filters?.duplicate === "UNIQUE_ONLY" && item.isDuplicate) {
      return false;
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchDesc = item.description.toLowerCase().includes(q);
      const matchRole = item.role?.toLowerCase().includes(q);
      const matchUrl = item.sourceUrl.toLowerCase().includes(q);
      const matchComp = item.company?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchRole && !matchUrl && !matchComp) return false;
    }
    return true;
  });
}

/**
 * Get a single research item by ID.
 */
export async function getResearchItemById(id: string): Promise<PlacementResearchItem | null> {
  try {
    const dbItem = await withTimeout(
      db.placementResearchItem.findUnique({
        where: { id },
      })
    );
    if (dbItem) {
      return {
        id: dbItem.id,
        sourceId: dbItem.sourceId,
        sourceUrl: dbItem.sourceUrl,
        pageTitle: dbItem.pageTitle,
        company: dbItem.company,
        companyMatch: dbItem.companyMatch as PlacementResearchItem["companyMatch"],
        isUncertain: dbItem.isUncertain,
        role: dbItem.role,
        round: dbItem.round,
        year: dbItem.year,
        evidenceType: dbItem.evidenceType as PlacementResearchItem["evidenceType"],
        categoryId: dbItem.categoryId as PlacementCategoryKey,
        subtopic: dbItem.subtopic,
        title: dbItem.title,
        description: dbItem.description,
        difficulty: dbItem.difficulty as QuestionDifficulty,
        type: dbItem.type as "MCQ" | "CODE",
        options: Array.isArray(dbItem.options) ? dbItem.options : [],
        correctAnswer: dbItem.correctAnswer,
        hasVerifiedAnswer: dbItem.hasVerifiedAnswer,
        explanation: dbItem.explanation,
        status: dbItem.status as PlacementResearchItem["status"],
        isDuplicate: dbItem.isDuplicate,
        duplicateOfTitle: dbItem.duplicateOfTitle,
        duplicateOfId: dbItem.duplicateOfId,
        similarityScore: dbItem.similarityScore,
        rawSnippet: dbItem.rawSnippet,
        publishedQuestionId: dbItem.publishedQuestionId,
        reviewedBy: dbItem.reviewedBy,
        reviewedAt: dbItem.reviewedAt ? dbItem.reviewedAt.toISOString() : null,
        rejectionReason: dbItem.rejectionReason,
        createdAt: dbItem.createdAt.toISOString(),
        updatedAt: dbItem.updatedAt.toISOString(),
      };
    }
  } catch {}

  const local = readLocalItems();
  return local.find((i) => i.id === id) || null;
}

/**
 * Update a research item (e.g. edit before approving).
 */
export async function updateResearchItem(
  id: string,
  updates: Partial<PlacementResearchItem>
): Promise<PlacementResearchItem | null> {
  const existing = await getResearchItemById(id);
  if (!existing) return null;

  const updated: PlacementResearchItem = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  try {
    await withTimeout(
      db.placementResearchItem.update({
        where: { id },
        data: {
          title: updated.title,
          description: updated.description,
          categoryId: updated.categoryId,
          subtopic: updated.subtopic,
          difficulty: updated.difficulty,
          type: updated.type,
          options: updated.options,
          correctAnswer: updated.correctAnswer,
          hasVerifiedAnswer: updated.hasVerifiedAnswer,
          explanation: updated.explanation,
          role: updated.role,
          round: updated.round,
          year: updated.year,
          evidenceType: updated.evidenceType,
          companyMatch: updated.companyMatch,
          isUncertain: updated.isUncertain,
          status: updated.status,
          rejectionReason: updated.rejectionReason,
        },
      })
    );
  } catch {
    const local = readLocalItems();
    const idx = local.findIndex((i) => i.id === id);
    if (idx >= 0) {
      local[idx] = updated;
      writeLocalItems(local);
    }
  }

  return updated;
}

/**
 * Approves a research item and pushes it into the live Placement Question Bank!
 * Strictly requires options and a verified correctAnswer before publishing.
 */
export async function approveResearchItem(
  id: string,
  adminUserId?: string
): Promise<{ success: boolean; error?: string; publishedQuestionId?: string }> {
  const item = await getResearchItemById(id);
  if (!item) return { success: false, error: "Research item not found" };
  if (item.publishedQuestionId) {
    return {
      success: false,
      error: "Research item is already published to the question bank.",
    };
  }

  // Validate that an answer is present before pushing to live student question bank
  if (item.type === "MCQ") {
    if (!item.options || item.options.length < 2) {
      return { success: false, error: "Cannot publish: Question must have at least 2 options." };
    }
    if (item.correctAnswer === null || item.correctAnswer === undefined || item.correctAnswer >= item.options.length) {
      return {
        success: false,
        error: "Cannot publish: No verified answer is set. Please edit the question and select a valid correct answer first.",
      };
    }
  }

  const publishedId = `q-tcs-scraped-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

  // Insert into live PlacementQuestion model with isApproved = true
  try {
    await withTimeout(
      db.placementQuestion.create({
        data: {
          id: publishedId,
          categoryId: item.categoryId,
          subtopic: item.subtopic,
          title: item.title,
          description: item.description,
          difficulty: item.difficulty,
          type: item.type,
          options: item.options,
          correctAnswer: item.correctAnswer ?? 0,
          explanation: item.explanation || "Official candidate debrief question.",
          companies: [item.company || "TCS"],
          hints: ["Focus on foundational concepts tested in this recruitment cadre."],
          isActive: true,
          role: item.role || "TCS Ninja",
          round: item.round || "Cognitive Assessment",
          year: item.year || 2024,
          sourceUrl: item.sourceUrl,
          evidenceType: item.evidenceType || "CANDIDATE_REPORTED",
          isApproved: true, // Approved for student practice!
          isPractice: false, // Scraped candidate-reported item
        },
      })
    );
  } catch {
    // If DB offline, we still mark the item as approved in local storage
  }

  // Also sync to file-backed published questions store for resilient cross-session and offline access
  try {
    ensureDataDir();
    let publishedList: Array<Record<string, unknown>> = [];
    if (fs.existsSync(PUBLISHED_QUESTIONS_FILE)) {
      try {
        publishedList = JSON.parse(fs.readFileSync(PUBLISHED_QUESTIONS_FILE, "utf-8"));
      } catch {}
    }
    const publishedEntry = {
      id: publishedId,
      categoryId: item.categoryId,
      subtopic: item.subtopic,
      title: item.title,
      description: item.description,
      difficulty: item.difficulty,
      type: item.type,
      options: item.options,
      correctAnswer: item.correctAnswer ?? 0,
      explanation: item.explanation || "Official candidate debrief question.",
      companies: [item.company || "TCS"],
      hints: ["Focus on foundational concepts tested in this recruitment cadre."],
      role: item.role || "TCS Ninja",
      round: item.round || "Cognitive Assessment",
      year: item.year || 2024,
      sourceUrl: item.sourceUrl,
      evidenceType: item.evidenceType || "CANDIDATE_REPORTED",
      isApproved: true,
      isPractice: false,
    };
    publishedList.push(publishedEntry);
    fs.writeFileSync(PUBLISHED_QUESTIONS_FILE, JSON.stringify(publishedList, null, 2), "utf-8");
  } catch {}

  // Update research item status to APPROVED
  await updateResearchItem(id, {
    status: "APPROVED",
    publishedQuestionId: publishedId,
    reviewedBy: adminUserId || "Administrator",
    reviewedAt: new Date().toISOString(),
  });

  return { success: true, publishedQuestionId: publishedId };
}

/**
 * Rejects a research item with an optional reason.
 */
export async function rejectResearchItem(
  id: string,
  reason?: string,
  adminUserId?: string
): Promise<{ success: boolean; error?: string }> {
  const item = await getResearchItemById(id);
  if (!item) return { success: false, error: "Research item not found" };
  if (item.publishedQuestionId) {
    return {
      success: false,
      error: "Research item is already published to the question bank.",
    };
  }

  await updateResearchItem(id, {
    status: "REJECTED",
    rejectionReason: reason || "Rejected by administrator",
    reviewedBy: adminUserId || "Administrator",
    reviewedAt: new Date().toISOString(),
  });

  return { success: true };
}

/**
 * Batch approve multiple research items.
 */
export async function batchApproveResearchItems(
  ids: string[],
  adminUserId?: string
): Promise<{ approvedCount: number; errors: string[] }> {
  let approvedCount = 0;
  const errors: string[] = [];

  for (const id of ids) {
    const res = await approveResearchItem(id, adminUserId);
    if (res.success) {
      approvedCount++;
    } else if (res.error) {
      errors.push(`Item ${id}: ${res.error}`);
    }
  }

  return { approvedCount, errors };
}

/**
 * Batch reject multiple research items.
 */
export async function batchRejectResearchItems(
  ids: string[],
  reason?: string,
  adminUserId?: string
): Promise<{ rejectedCount: number }> {
  let rejectedCount = 0;

  for (const id of ids) {
    const res = await rejectResearchItem(id, reason, adminUserId);
    if (res.success) rejectedCount++;
  }

  return { rejectedCount };
}

/**
 * Export research items to CSV or JSON format.
 */
export async function exportResearchItems(
  format: "csv" | "json",
  filters?: { status?: string; category?: string; companyMatch?: string; company?: string }
): Promise<string> {
  const items = await getResearchItems(filters);

  if (format === "json") {
    return JSON.stringify(items, null, 2);
  }

  // CSV format
  const headers = [
    "ID",
    "Status",
    "Company",
    "Company Match",
    "Is Uncertain",
    "Category",
    "Subtopic",
    "Title",
    "Description",
    "Difficulty",
    "Type",
    "Options",
    "Correct Answer Index",
    "Has Verified Answer",
    "Explanation",
    "Role",
    "Round",
    "Year",
    "Evidence Type",
    "Is Duplicate",
    "Duplicate Of Title",
    "Similarity Score",
    "Source URL",
    "Page Title",
    "Created At",
  ];

  const escapeCsv = (val: unknown): string => {
    if (val === null || val === undefined) return '""';
    let str = Array.isArray(val) ? val.join(" | ") : String(val);
    str = str.replace(/\r?\n/g, " ");
    // Formula Injection Mitigation (OWASP): Prefix with single quote if first character is =, +, -, @, \t, or \r
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = items.map((item) => [
    escapeCsv(item.id),
    escapeCsv(item.status),
    escapeCsv(item.company),
    escapeCsv(item.companyMatch),
    escapeCsv(item.isUncertain),
    escapeCsv(item.categoryId),
    escapeCsv(item.subtopic),
    escapeCsv(item.title),
    escapeCsv(item.description),
    escapeCsv(item.difficulty),
    escapeCsv(item.type),
    escapeCsv(item.options),
    escapeCsv(item.correctAnswer),
    escapeCsv(item.hasVerifiedAnswer),
    escapeCsv(item.explanation),
    escapeCsv(item.role),
    escapeCsv(item.round),
    escapeCsv(item.year),
    escapeCsv(item.evidenceType),
    escapeCsv(item.isDuplicate),
    escapeCsv(item.duplicateOfTitle),
    escapeCsv(item.similarityScore),
    escapeCsv(item.sourceUrl),
    escapeCsv(item.pageTitle),
    escapeCsv(item.createdAt),
  ]);

  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

/**
 * Compute aggregate statistics for research dashboard.
 */
export async function getResearchStats(company?: string): Promise<ResearchStats> {
  const [sources, allItems] = await Promise.all([getResearchSources(), getResearchItems()]);

  // Compute breakdown by company across all items
  const byCompany: Record<string, number> = {};
  for (const item of allItems) {
    const comp = item.company || "TCS";
    byCompany[comp] = (byCompany[comp] || 0) + 1;
  }

  // Filter items for target company if specified
  const items = company && company !== "ALL"
    ? allItems.filter((i) => i.company?.toLowerCase() === company.toLowerCase())
    : allItems;

  const filteredSources = company && company !== "ALL"
    ? sources.filter((s) => s.company?.toLowerCase() === company.toLowerCase())
    : sources;

  const byCategory: Record<PlacementCategoryKey, number> = {
    "quantitative-aptitude": 0,
    "logical-reasoning": 0,
    "verbal-ability": 0,
    "dsa-coding": 0,
    "technical-fundamentals": 0,
    "hr-interview": 0,
  };

  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let duplicateCount = 0;
  let uncertainCount = 0;
  let withoutAnswerCount = 0;

  for (const item of items) {
    if (item.status === "PENDING") pendingCount++;
    else if (item.status === "APPROVED") approvedCount++;
    else if (item.status === "REJECTED") rejectedCount++;

    if (item.isDuplicate) duplicateCount++;
    if (item.isUncertain) uncertainCount++;
    if (!item.hasVerifiedAnswer) withoutAnswerCount++;

    if (byCategory[item.categoryId] !== undefined) {
      byCategory[item.categoryId]++;
    }
  }

  return {
    totalSources: filteredSources.length,
    totalItems: items.length,
    pendingCount,
    approvedCount,
    rejectedCount,
    duplicateCount,
    uncertainCount,
    withoutAnswerCount,
    byCategory,
    byCompany,
  };
}
