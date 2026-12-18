import { db } from "@/lib/db";
import { COMPANY_PROFILES, type CompanyProfileData } from "@/lib/placement/companyProfiles";
import { GENERAL_APTITUDE_QUESTIONS } from "@/lib/placement/generalAptitudeData";
import { PLACEMENT_QUESTIONS } from "@/lib/placement/placementData";
import {
  embedAiBatch,
  embedAiText,
  generateAiText,
  getActiveEmbeddingTarget,
  isAnyAiConfigured,
  type AiProviderName,
} from "./aiProvider";

export interface DocumentPageInput {
  pageNumber?: number | null;
  text: string;
}

export interface IngestDocumentInput {
  sourceKey: string;
  sourceType:
    | "COMPANY_PROFILE"
    | "PLACEMENT_QUESTION"
    | "GENERAL_APTITUDE"
    | "DSA_PROBLEM"
    | "PDF_DOCUMENT"
    | "WEB_ARTICLE"
    | "CUSTOM";
  title: string;
  company?: string | null;
  sourceUrl?: string | null;
  sourcePdfName?: string | null;
  pageNumber?: number | null;
  isApproved: boolean;
  metadata?: Record<string, unknown>;
  pages: DocumentPageInput[];
  chunkSize?: number;
  overlap?: number;
}

export interface ChunkRecord {
  chunkIndex: number;
  content: string;
  pageNumber: number | null;
  tokenCount: number;
}

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  sourceKey: string;
  sourceType: string;
  title: string;
  company: string | null;
  sourceUrl: string | null;
  sourcePdfName: string | null;
  pageNumber: number | null;
  content: string;
  score: number;
  retrievalMethod: "pgvector" | "keyword";
}

export interface RagSourceReference {
  index: number;
  title: string;
  sourceType: string;
  company: string | null;
  sourceUrl: string | null;
  sourcePdfName: string | null;
  pageNumber: number | null;
  score: number;
}

export interface GroundedRagResponse {
  evidenceAvailable: boolean;
  answer: string;
  mode: "CLOUDFLARE_RAG" | "GEMINI_RAG" | "RETRIEVAL_ONLY" | "NO_EVIDENCE";
  provider?: AiProviderName;
  model?: string;
  fallbackReason?: string;
  sources: RagSourceReference[];
  chunks: RetrievedChunk[];
}

const DEFAULT_CHUNK_SIZE = 1000;
const DEFAULT_CHUNK_OVERLAP = 150;
const EMBED_BATCH_SIZE = 20;

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
  "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on",
  "or", "should", "tell", "that", "the", "this", "to", "what", "when",
  "where", "which", "who", "why", "with", "you", "your", "about", "explain",
]);

function normalizeText(raw: string): string {
  return raw.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Split page-level text into overlapping chunks while preserving page numbers.
 */
export function chunkDocumentPages(
  pages: DocumentPageInput[],
  options?: { chunkSize?: number; overlap?: number }
): ChunkRecord[] {
  const chunkSize = Math.max(200, options?.chunkSize ?? DEFAULT_CHUNK_SIZE);
  const overlap = Math.min(Math.floor(chunkSize / 3), Math.max(0, options?.overlap ?? DEFAULT_CHUNK_OVERLAP));
  const chunks: ChunkRecord[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const clean = normalizeText(page.text);
    if (!clean) continue;

    if (clean.length <= chunkSize) {
      chunks.push({
        chunkIndex: chunkIndex++,
        content: clean,
        pageNumber: page.pageNumber ?? null,
        tokenCount: estimateTokens(clean),
      });
      continue;
    }

    let start = 0;
    while (start < clean.length) {
      let end = Math.min(clean.length, start + chunkSize);

      // Prefer breaking on paragraph or sentence boundary when not at end
      if (end < clean.length) {
        const lastPara = clean.lastIndexOf("\n\n", end);
        const lastSentence = clean.lastIndexOf(". ", end);
        const lastSpace = clean.lastIndexOf(" ", end);
        if (lastPara > start + chunkSize * 0.5) {
          end = lastPara + 2;
        } else if (lastSentence > start + chunkSize * 0.5) {
          end = lastSentence + 2;
        } else if (lastSpace > start + chunkSize * 0.5) {
          end = lastSpace + 1;
        }
      }

      const slice = clean.slice(start, end).trim();
      if (slice.length > 0) {
        chunks.push({
          chunkIndex: chunkIndex++,
          content: slice,
          pageNumber: page.pageNumber ?? null,
          tokenCount: estimateTokens(slice),
        });
      }

      if (end >= clean.length) break;
      start = Math.max(start + 1, end - overlap);
    }
  }

  return chunks;
}

function formatVectorLiteral(values: number[]): string {
  return `[${values.map((v) => (Number.isFinite(v) ? v.toFixed(6) : "0")).join(",")}]`;
}

/**
 * Ingest or re-ingest a document into rag_documents and rag_chunks (with optional pgvector embeddings).
 */
export async function ingestDocumentToRag(input: IngestDocumentInput): Promise<{
  documentId: string;
  sourceKey: string;
  chunkCount: number;
  embeddedCount: number;
  embeddingModel: string | null;
}> {
  const chunks = chunkDocumentPages(input.pages, {
    chunkSize: input.chunkSize,
    overlap: input.overlap,
  });

  const doc = await db.ragDocument.upsert({
    where: { sourceKey: input.sourceKey },
    create: {
      sourceKey: input.sourceKey,
      sourceType: input.sourceType,
      title: input.title,
      company: input.company ?? null,
      sourceUrl: input.sourceUrl ?? null,
      sourcePdfName: input.sourcePdfName ?? null,
      pageNumber: input.pageNumber ?? null,
      isApproved: input.isApproved,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    },
    update: {
      sourceType: input.sourceType,
      title: input.title,
      company: input.company ?? null,
      sourceUrl: input.sourceUrl ?? null,
      sourcePdfName: input.sourcePdfName ?? null,
      pageNumber: input.pageNumber ?? null,
      isApproved: input.isApproved,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    },
  });

  await db.ragChunk.deleteMany({
    where: { documentId: doc.id },
  });

  if (chunks.length === 0) {
    return {
      documentId: doc.id,
      sourceKey: doc.sourceKey,
      chunkCount: 0,
      embeddedCount: 0,
      embeddingModel: null,
    };
  }

  const insertedChunks: Array<{ id: string; content: string }> = [];
  for (const chunk of chunks) {
    const created = await db.ragChunk.create({
      data: {
        documentId: doc.id,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        company: input.company ?? null,
        pageNumber: chunk.pageNumber ?? input.pageNumber ?? null,
        tokenCount: chunk.tokenCount,
      },
      select: { id: true, content: true },
    });
    insertedChunks.push(created);
  }

  let embeddedCount = 0;
  let embeddingModel: string | null = null;

  if (isAnyAiConfigured()) {
    for (let i = 0; i < insertedChunks.length; i += EMBED_BATCH_SIZE) {
      const batch = insertedChunks.slice(i, i + EMBED_BATCH_SIZE);
      const embedRes = await embedAiBatch(
        batch.map((b) => b.content),
        "RETRIEVAL_DOCUMENT"
      );

      if (!embedRes.ok) {
        continue;
      }

      embeddingModel = embedRes.model;
      for (let j = 0; j < batch.length; j++) {
        const vectorLiteral = formatVectorLiteral(embedRes.embeddings[j]);
        await db.$executeRawUnsafe(
          `UPDATE rag_chunks SET embedding = $1::vector, embedding_model = $2 WHERE id = $3`,
          vectorLiteral,
          embedRes.model,
          batch[j].id
        );
        embeddedCount++;
      }
    }
  }

  return {
    documentId: doc.id,
    sourceKey: doc.sourceKey,
    chunkCount: insertedChunks.length,
    embeddedCount,
    embeddingModel,
  };
}

function formatCompanyProfileText(profile: CompanyProfileData): string {
  const lines: string[] = [
    `Company: ${profile.officialName} (${profile.key})`,
    `Type: ${profile.companyType} | Headquarters: ${profile.headquarters}`,
    `Overview: ${profile.overview}`,
    `Products & Services: ${profile.productsAndServices.join("; ")}`,
    `Technologies & Domains: ${profile.technologiesAndDomains.join("; ")}`,
    `Industries: ${profile.industriesAndClients.industries.join(", ")}. ${profile.industriesAndClients.clientsNote}`,
    `Fresher Roles: ${profile.fresherRoles.join("; ")}`,
    `Recruitment Process:`,
    ...profile.recruitmentRounds.map((r) => `- ${r.step} (${r.title}): ${r.focus}`),
    `Technical Interview Topics: ${profile.technicalPrepTopics.join("; ")}`,
    `Common HR Questions:`,
    ...profile.hrQuestions.map((hq) => `Q: ${hq.question}\nSample Approach: ${hq.sampleAnswer}`),
    `Sources (Last Verified ${profile.lastVerified}): ${profile.sources.map((s) => `${s.label} (${s.url})`).join("; ")}`,
  ];
  return lines.join("\n");
}

const SYNC_MANAGED_SOURCE_TYPES = [
  "COMPANY_PROFILE",
  "PLACEMENT_QUESTION",
  "GENERAL_APTITUDE",
  "DSA_PROBLEM",
] as const;

function formatCompanyList(companies?: string[] | null, fallback = "General"): string {
  const cleaned = (companies ?? []).map((c) => c.trim()).filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)).join(", ") : fallback;
}

function companyMatchesFilter(companyValue: string | null | undefined, filter: string): boolean {
  if (!companyValue) return false;
  const target = filter.trim().toLowerCase();
  if (!target) return true;
  return companyValue
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .some((part) => part === target);
}

/**
 * Sync approved company profiles, placement questions, general aptitude questions,
 * and DSA problems into the RAG index, and prune stale/deactivated synced entries.
 * Pending, rejected, duplicate, and unapproved records are strictly excluded.
 */
export async function syncApprovedKnowledgeBaseToRag(): Promise<{
  profilesIndexed: number;
  staticQuestionsIndexed: number;
  generalAptitudeIndexed: number;
  dbQuestionsIndexed: number;
  dsaProblemsIndexed: number;
  stalePruned: number;
  totalChunks: number;
  totalEmbedded: number;
}> {
  let profilesIndexed = 0;
  let staticQuestionsIndexed = 0;
  let generalAptitudeIndexed = 0;
  let dbQuestionsIndexed = 0;
  let dsaProblemsIndexed = 0;
  let totalChunks = 0;
  let totalEmbedded = 0;
  const activeSourceKeys = new Set<string>();

  // 1. Company Profiles
  for (const profile of COMPANY_PROFILES) {
    const sourceKey = `company-profile:${profile.key}`;
    activeSourceKeys.add(sourceKey);
    const res = await ingestDocumentToRag({
      sourceKey,
      sourceType: "COMPANY_PROFILE",
      title: `${profile.officialName} — Placement & Interview Profile`,
      company: profile.key,
      sourceUrl: profile.sources[0]?.url ?? null,
      isApproved: true,
      metadata: {
        companyType: profile.companyType,
        lastVerified: profile.lastVerified,
      },
      pages: [{ pageNumber: 1, text: formatCompanyProfileText(profile) }],
    });
    profilesIndexed++;
    totalChunks += res.chunkCount;
    totalEmbedded += res.embeddedCount;
  }

  // 2. Approved static placement questions
  const approvedStatic = PLACEMENT_QUESTIONS.filter(
    (q) => q.isApproved !== false && q.isActive !== false
  );
  for (const q of approvedStatic) {
    const sourceKey = `static-question:${q.id}`;
    activeSourceKeys.add(sourceKey);
    const companyField = formatCompanyList(q.companies, "General");
    const textParts = [
      `Question Title: ${q.title}`,
      `Category: ${q.categoryId} | Subtopic: ${q.subtopic} | Difficulty: ${q.difficulty}`,
      `Companies: ${companyField}`,
      q.role ? `Role: ${q.role}` : "",
      q.round ? `Round: ${q.round}` : "",
      `Question: ${q.description}`,
      q.options && q.options.length > 0 ? `Options: ${q.options.join(" | ")}` : "",
      `Explanation: ${q.explanation}`,
    ].filter(Boolean);

    const res = await ingestDocumentToRag({
      sourceKey,
      sourceType: "PLACEMENT_QUESTION",
      title: q.title,
      company: companyField,
      sourceUrl: q.sourceUrl ?? null,
      isApproved: true,
      metadata: {
        categoryId: q.categoryId,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        companies: q.companies,
        evidenceType: q.evidenceType ?? "SKILLFORGE_PRACTICE",
      },
      pages: [{ pageNumber: 1, text: textParts.join("\n") }],
    });
    staticQuestionsIndexed++;
    totalChunks += res.chunkCount;
    totalEmbedded += res.embeddedCount;
  }

  // 3. Approved General Aptitude questions (120-question bank)
  const approvedGeneralAptitude = GENERAL_APTITUDE_QUESTIONS.filter(
    (q) => q.isApproved !== false && q.isActive !== false
  );
  for (const q of approvedGeneralAptitude) {
    const sourceKey = `general-aptitude:${q.id}`;
    activeSourceKeys.add(sourceKey);
    const companyField = formatCompanyList(q.companies, "General Aptitude");
    const textParts = [
      `General Aptitude Question: ${q.title}`,
      `Category: ${q.categoryId} | Subtopic: ${q.subtopic} | Difficulty: ${q.difficulty}`,
      `Question: ${q.description}`,
      q.options && q.options.length > 0 ? `Options: ${q.options.join(" | ")}` : "",
      `Explanation: ${q.explanation}`,
    ].filter(Boolean);

    const res = await ingestDocumentToRag({
      sourceKey,
      sourceType: "GENERAL_APTITUDE",
      title: q.title,
      company: companyField,
      sourceUrl: q.sourceUrl ?? null,
      isApproved: true,
      metadata: {
        categoryId: q.categoryId,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        evidenceType: q.evidenceType ?? "SKILLFORGE_PRACTICE",
      },
      pages: [{ pageNumber: 1, text: textParts.join("\n") }],
    });
    generalAptitudeIndexed++;
    totalChunks += res.chunkCount;
    totalEmbedded += res.embeddedCount;
  }

  // 4. Approved & active DB placement questions (explicitly excludes unapproved/pending/rejected/duplicate items)
  const approvedDbQuestions = await db.placementQuestion.findMany({
    where: {
      isActive: true,
      isApproved: true,
    },
    select: {
      id: true,
      categoryId: true,
      subtopic: true,
      title: true,
      description: true,
      difficulty: true,
      options: true,
      explanation: true,
      companies: true,
      role: true,
      round: true,
      year: true,
      sourceUrl: true,
      sourcePdfName: true,
      sourcePage: true,
      evidenceType: true,
    },
  });

  for (const q of approvedDbQuestions) {
    const sourceKey = `db-question:${q.id}`;
    activeSourceKeys.add(sourceKey);
    const companyField = formatCompanyList(q.companies, "General");
    const textParts = [
      `Question Title: ${q.title}`,
      `Category: ${q.categoryId} | Subtopic: ${q.subtopic} | Difficulty: ${q.difficulty}`,
      `Companies: ${companyField}`,
      q.role ? `Role: ${q.role}` : "",
      q.round ? `Round: ${q.round}` : "",
      q.year ? `Year: ${q.year}` : "",
      `Question: ${q.description}`,
      q.options.length > 0 ? `Options: ${q.options.join(" | ")}` : "",
      `Explanation: ${q.explanation}`,
    ].filter(Boolean);

    const res = await ingestDocumentToRag({
      sourceKey,
      sourceType: "PLACEMENT_QUESTION",
      title: q.title,
      company: companyField,
      sourceUrl: q.sourceUrl ?? null,
      sourcePdfName: q.sourcePdfName ?? null,
      pageNumber: q.sourcePage ?? null,
      isApproved: true,
      metadata: {
        categoryId: q.categoryId,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        companies: q.companies,
        evidenceType: q.evidenceType,
      },
      pages: [{ pageNumber: q.sourcePage ?? 1, text: textParts.join("\n") }],
    });
    dbQuestionsIndexed++;
    totalChunks += res.chunkCount;
    totalEmbedded += res.embeddedCount;
  }

  // 5. DSA Problems from DB
  const dsaProblems = await db.dsaProblem.findMany({
    include: {
      hints: {
        orderBy: { position: "asc" },
      },
    },
  });

  for (const p of dsaProblems) {
    const sourceKey = `dsa-problem:${p.id}`;
    activeSourceKeys.add(sourceKey);
    const companyField = formatCompanyList(
      p.companyRelevance ? p.companyRelevance.split(",") : [],
      "DSA Practice"
    );
    const textParts = [
      `DSA Problem: ${p.title}`,
      `Difficulty: ${p.difficulty}`,
      p.tags ? `Topics/Tags: ${p.tags}` : "",
      p.companyRelevance ? `Company Relevance: ${companyField}` : "",
      `Description: ${p.description}`,
      p.constraints ? `Constraints: ${p.constraints}` : "",
      p.hints.length > 0 ? `Hints: ${p.hints.map((h) => h.content).join(" | ")}` : "",
      p.solutionExplanation ? `Solution Approach: ${p.solutionExplanation}` : "",
    ].filter(Boolean);

    const res = await ingestDocumentToRag({
      sourceKey,
      sourceType: "DSA_PROBLEM",
      title: p.title,
      company: companyField,
      isApproved: true,
      metadata: {
        difficulty: p.difficulty,
        tags: p.tags ?? null,
      },
      pages: [{ pageNumber: 1, text: textParts.join("\n") }],
    });
    dsaProblemsIndexed++;
    totalChunks += res.chunkCount;
    totalEmbedded += res.embeddedCount;
  }

  // 6. Prune stale synced documents that were deactivated, unapproved, or removed
  const existingSyncedDocs = await db.ragDocument.findMany({
    where: {
      sourceType: { in: [...SYNC_MANAGED_SOURCE_TYPES] },
    },
    select: { id: true, sourceKey: true },
  });
  const staleIds = existingSyncedDocs
    .filter((doc) => !activeSourceKeys.has(doc.sourceKey))
    .map((doc) => doc.id);

  let stalePruned = 0;
  if (staleIds.length > 0) {
    const deleted = await db.ragDocument.deleteMany({
      where: { id: { in: staleIds } },
    });
    stalePruned = deleted.count;
  }

  return {
    profilesIndexed,
    staticQuestionsIndexed,
    generalAptitudeIndexed,
    dbQuestionsIndexed,
    dsaProblemsIndexed,
    stalePruned,
    totalChunks,
    totalEmbedded,
  };
}

function extractKeywords(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(tokens));
}

function scoreLexicalMatch(keywords: string[], title: string, company: string | null, content: string): number {
  if (keywords.length === 0) return 0;
  const haystack = `${title} ${company ?? ""} ${content}`.toLowerCase();
  let matched = 0;
  let bonus = 0;

  for (const kw of keywords) {
    if (haystack.includes(kw)) {
      matched++;
      if (title.toLowerCase().includes(kw) || (company && company.toLowerCase().includes(kw))) {
        bonus += 0.15;
      }
    }
  }

  if (matched === 0) return 0;
  return Math.min(1, matched / keywords.length + bonus);
}

interface RawVectorRow {
  chunk_id: string;
  document_id: string;
  source_key: string;
  source_type: string;
  title: string;
  company: string | null;
  source_url: string | null;
  source_pdf_name: string | null;
  page_number: number | null;
  content: string;
  similarity: number;
}

/**
 * Retrieve top-K approved chunks using pgvector cosine similarity (when embeddings exist)
 * or lexical keyword ranking fallback. Unapproved documents are always excluded.
 */
export async function retrieveGroundedContext(
  query: string,
  options?: { company?: string; topK?: number }
): Promise<RetrievedChunk[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const topK = Math.min(15, Math.max(1, options?.topK ?? 5));
  const companyFilter = options?.company?.trim() || null;

  // 1. Try semantic pgvector retrieval using the active embedding provider & matching embedding_model
  if (isAnyAiConfigured()) {
    const embedRes = await embedAiText(cleanQuery, "RETRIEVAL_QUERY");
    if (embedRes.ok) {
      const vectorLiteral = formatVectorLiteral(embedRes.values);
      const rows = companyFilter
        ? await db.$queryRawUnsafe<RawVectorRow[]>(
            `SELECT
               c.id AS chunk_id,
               d.id AS document_id,
               d.source_key,
               d.source_type,
               d.title,
               COALESCE(c.company, d.company) AS company,
               d.source_url,
               d.source_pdf_name,
               COALESCE(c.page_number, d.page_number) AS page_number,
               c.content,
               (1 - (c.embedding <=> $1::vector))::float8 AS similarity
             FROM rag_chunks c
             INNER JOIN rag_documents d ON d.id = c.document_id
             WHERE d.is_approved = true
               AND c.embedding IS NOT NULL
               AND c.embedding_model = $2
               AND (',' || LOWER(REGEXP_REPLACE(COALESCE(c.company, d.company, ''), '\s*,\s*', ',', 'g')) || ',') LIKE ('%,' || LOWER($3) || ',%')
             ORDER BY c.embedding <=> $1::vector ASC
             LIMIT $4`,
            vectorLiteral,
            embedRes.model,
            companyFilter,
            topK
          )
        : await db.$queryRawUnsafe<RawVectorRow[]>(
            `SELECT
               c.id AS chunk_id,
               d.id AS document_id,
               d.source_key,
               d.source_type,
               d.title,
               COALESCE(c.company, d.company) AS company,
               d.source_url,
               d.source_pdf_name,
               COALESCE(c.page_number, d.page_number) AS page_number,
               c.content,
               (1 - (c.embedding <=> $1::vector))::float8 AS similarity
             FROM rag_chunks c
             INNER JOIN rag_documents d ON d.id = c.document_id
             WHERE d.is_approved = true
               AND c.embedding IS NOT NULL
               AND c.embedding_model = $2
             ORDER BY c.embedding <=> $1::vector ASC
             LIMIT $3`,
            vectorLiteral,
            embedRes.model,
            topK
          );

      const minSimilarity = embedRes.provider === "cloudflare" ? 0.70 : 0.35;
      const relevant = rows.filter((r) => Number(r.similarity) >= minSimilarity);
      if (relevant.length > 0) {
        return relevant.map((r) => ({
          chunkId: r.chunk_id,
          documentId: r.document_id,
          sourceKey: r.source_key,
          sourceType: r.source_type,
          title: r.title,
          company: r.company,
          sourceUrl: r.source_url,
          sourcePdfName: r.source_pdf_name,
          pageNumber: r.page_number,
          content: r.content,
          score: Number(Number(r.similarity).toFixed(4)),
          retrievalMethod: "pgvector",
        }));
      }
    }
  }

  // 2. Lexical fallback over approved chunks only
  const keywords = extractKeywords(cleanQuery);
  if (keywords.length === 0) return [];

  const candidateChunks = await db.ragChunk.findMany({
    where: {
      document: {
        isApproved: true,
        ...(companyFilter
          ? {
              company: {
                contains: companyFilter,
                mode: "insensitive",
              },
            }
          : {}),
      },
    },
    include: {
      document: {
        select: {
          id: true,
          sourceKey: true,
          sourceType: true,
          title: true,
          company: true,
          sourceUrl: true,
          sourcePdfName: true,
          pageNumber: true,
        },
      },
    },
    take: 400,
    orderBy: { createdAt: "desc" },
  });

  const scored: RetrievedChunk[] = [];
  for (const row of candidateChunks) {
    const company = row.company ?? row.document.company;
    if (companyFilter && !companyMatchesFilter(company, companyFilter)) {
      continue;
    }
    const score = scoreLexicalMatch(keywords, row.document.title, company, row.content);
    if (score >= 0.25) {
      scored.push({
        chunkId: row.id,
        documentId: row.document.id,
        sourceKey: row.document.sourceKey,
        sourceType: row.document.sourceType,
        title: row.document.title,
        company,
        sourceUrl: row.document.sourceUrl,
        sourcePdfName: row.document.sourcePdfName,
        pageNumber: row.pageNumber ?? row.document.pageNumber,
        content: row.content,
        score: Number(score.toFixed(4)),
        retrievalMethod: "keyword",
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

/**
 * Generate a grounded answer with source citations from approved SkillForge documents.
 * Explicitly states when evidence is unavailable instead of inventing facts.
 */
export async function generateGroundedRagAnswer(
  query: string,
  options?: { company?: string; topK?: number }
): Promise<GroundedRagResponse> {
  const chunks = await retrieveGroundedContext(query, options);

  if (chunks.length === 0) {
    return {
      evidenceAvailable: false,
      mode: "NO_EVIDENCE",
      answer:
        "I could not find verified information matching your question in SkillForge's approved knowledge base. Please try rephrasing your query or selecting a specific company.",
      sources: [],
      chunks: [],
    };
  }

  const sources: RagSourceReference[] = chunks.map((chunk, idx) => ({
    index: idx + 1,
    title: chunk.title,
    sourceType: chunk.sourceType,
    company: chunk.company,
    sourceUrl: chunk.sourceUrl,
    sourcePdfName: chunk.sourcePdfName,
    pageNumber: chunk.pageNumber,
    score: chunk.score,
  }));

  const contextBlock = chunks
    .map((c, idx) => {
      const meta = [
        c.company ? `Company: ${c.company}` : null,
        c.sourcePdfName ? `PDF: ${c.sourcePdfName}` : null,
        c.pageNumber ? `Page: ${c.pageNumber}` : null,
        c.sourceUrl ? `URL: ${c.sourceUrl}` : null,
      ]
        .filter(Boolean)
        .join(" | ");
      return `[Source ${idx + 1}] ${c.title}${meta ? ` (${meta})` : ""}\n${c.content}`;
    })
    .join("\n\n---\n\n");

  if (!isAnyAiConfigured()) {
    const excerptSummary = chunks
      .slice(0, 3)
      .map((c, idx) => `[Source ${idx + 1}] ${c.title}: ${c.content.slice(0, 260)}...`)
      .join("\n\n");

    return {
      evidenceAvailable: true,
      mode: "RETRIEVAL_ONLY",
      fallbackReason: "NO_AI_PROVIDER_CONFIGURED",
      answer: `Relevant verified excerpts found in SkillForge's knowledge base:\n\n${excerptSummary}`,
      sources,
      chunks,
    };
  }

  const llmRes = await generateAiText({
    systemInstruction: [
      "You are SkillForge's grounded placement and technical assistant.",
      "Answer ONLY using the provided [Source N] excerpts.",
      "Cite supporting sources inline as [Source 1], [Source 2], etc.",
      "If the provided sources do not contain enough evidence to answer a part of the question, explicitly state that the information is not available in the verified sources. Never invent company facts, salaries, or interview questions.",
    ].join(" "),
    messages: [
      {
        role: "user",
        text: `Question: ${query}\n\nVerified Context:\n${contextBlock}`,
      },
    ],
    temperature: 0.2,
    maxOutputTokens: 900,
  });

  if (!llmRes.ok) {
    const excerptSummary = chunks
      .slice(0, 3)
      .map((c, idx) => `[Source ${idx + 1}] ${c.title}: ${c.content.slice(0, 260)}...`)
      .join("\n\n");

    return {
      evidenceAvailable: true,
      mode: "RETRIEVAL_ONLY",
      fallbackReason: llmRes.reason,
      answer: `Relevant verified excerpts found in SkillForge's knowledge base:\n\n${excerptSummary}`,
      sources,
      chunks,
    };
  }

  return {
    evidenceAvailable: true,
    mode: llmRes.provider === "cloudflare" ? "CLOUDFLARE_RAG" : "GEMINI_RAG",
    provider: llmRes.provider,
    model: llmRes.model,
    answer: llmRes.text,
    sources,
    chunks,
  };
}

/**
 * Safely re-index existing rag_chunks whose embedding is NULL or generated by a different model,
 * without deleting or modifying any documents or chunk text.
 */
export async function reindexRagEmbeddings(options?: { limit?: number }): Promise<{
  targetModel: string | null;
  processed: number;
  reindexed: number;
  failed: number;
}> {
  const target = getActiveEmbeddingTarget();
  if (!target) {
    return { targetModel: null, processed: 0, reindexed: 0, failed: 0 };
  }

  const maxRows = Math.min(500, Math.max(1, options?.limit ?? 100));
  const candidates = await db.$queryRawUnsafe<Array<{ id: string; content: string }>>(
    `SELECT id, content
     FROM rag_chunks
     WHERE embedding IS NULL OR embedding_model IS DISTINCT FROM $1
     ORDER BY created_at ASC
     LIMIT $2`,
    target.model,
    maxRows
  );

  let reindexed = 0;
  let failed = 0;

  for (let i = 0; i < candidates.length; i += EMBED_BATCH_SIZE) {
    const batch = candidates.slice(i, i + EMBED_BATCH_SIZE);
    const embedRes = await embedAiBatch(
      batch.map((b) => b.content),
      "RETRIEVAL_DOCUMENT"
    );

    if (!embedRes.ok) {
      failed += batch.length;
      continue;
    }

    for (let j = 0; j < batch.length; j++) {
      const vectorLiteral = formatVectorLiteral(embedRes.embeddings[j]);
      await db.$executeRawUnsafe(
        `UPDATE rag_chunks SET embedding = $1::vector, embedding_model = $2 WHERE id = $3`,
        vectorLiteral,
        embedRes.model,
        batch[j].id
      );
      reindexed++;
    }
  }

  return {
    targetModel: target.model,
    processed: candidates.length,
    reindexed,
    failed,
  };
}

/**
 * Return current RAG index statistics without exposing secrets or raw unapproved content.
 */
export async function getRagIndexStats(): Promise<{
  totalDocuments: number;
  approvedDocuments: number;
  totalChunks: number;
  embeddedChunks: number;
  activeEmbeddingModel: string | null;
  chunksMatchingActiveModel: number;
  chunksNeedingReindex: number;
  embeddingModels: Array<{ model: string | null; count: number }>;
}> {
  const target = getActiveEmbeddingTarget();
  const activeModel = target?.model ?? null;

  const [totalDocuments, approvedDocuments, totalChunks, embeddedRows, modelBreakdown] =
    await Promise.all([
      db.ragDocument.count(),
      db.ragDocument.count({ where: { isApproved: true } }),
      db.ragChunk.count(),
      db.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT COUNT(*)::bigint AS count FROM rag_chunks WHERE embedding IS NOT NULL`
      ),
      db.$queryRawUnsafe<Array<{ embedding_model: string | null; count: bigint }>>(
        `SELECT embedding_model, COUNT(*)::bigint AS count FROM rag_chunks GROUP BY embedding_model`
      ),
    ]);

  const embeddingModels = modelBreakdown.map((r) => ({
    model: r.embedding_model,
    count: Number(r.count),
  }));

  const chunksMatchingActiveModel = activeModel
    ? embeddingModels.find((m) => m.model === activeModel)?.count ?? 0
    : 0;

  return {
    totalDocuments,
    approvedDocuments,
    totalChunks,
    embeddedChunks: Number(embeddedRows[0]?.count ?? 0),
    activeEmbeddingModel: activeModel,
    chunksMatchingActiveModel,
    chunksNeedingReindex: Math.max(0, totalChunks - chunksMatchingActiveModel),
    embeddingModels,
  };
}
