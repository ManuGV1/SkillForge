import { PlacementCategoryKey, QuestionDifficulty } from "./placementTypes";

export type ResearchSourceStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type ResearchItemStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CompanyMatchConfidence = "EXACT" | "CONFIDENT" | "UNCERTAIN";
export type EvidenceType = "CANDIDATE_REPORTED" | "SYLLABUS_ALIGNED" | "SKILLFORGE_PRACTICE";

export interface PlacementResearchSource {
  id: string;
  url: string;
  domain: string;
  title?: string | null;
  company: string;
  status: ResearchSourceStatus;
  itemCount: number;
  errorMessage?: string | null;
  httpStatus?: number | null;
  extractedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlacementResearchItem {
  id: string;
  sourceId?: string | null;
  sourceUrl: string;
  pageTitle?: string | null;
  company: string; // e.g. "TCS"
  companyMatch: CompanyMatchConfidence;
  isUncertain: boolean;
  role?: string | null; // e.g. "TCS Ninja", "TCS Digital", "TCS Prime", "ASE-T"
  round?: string | null; // e.g. "Cognitive Assessment", "Advanced Coding", "Technical Interview", "HR & Behavioral"
  year?: number | null; // e.g. 2024, 2025
  evidenceType: EvidenceType;
  categoryId: PlacementCategoryKey;
  subtopic: string;
  title: string;
  description: string;
  difficulty: QuestionDifficulty;
  type: "MCQ" | "CODE";
  options: string[];
  correctAnswer?: number | null; // null if source did NOT provide an answer
  hasVerifiedAnswer: boolean;
  explanation?: string | null;
  status: ResearchItemStatus; // PENDING by default
  isDuplicate: boolean;
  duplicateOfTitle?: string | null;
  duplicateOfId?: string | null;
  similarityScore?: number | null;
  rawSnippet?: string | null;
  publishedQuestionId?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchStats {
  totalSources: number;
  totalItems: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  duplicateCount: number;
  uncertainCount: number;
  withoutAnswerCount: number;
  byCategory: Record<PlacementCategoryKey, number>;
  byCompany?: Record<string, number>;
}

export interface ExtractedQuestionCandidate {
  title: string;
  description: string;
  categoryId: PlacementCategoryKey;
  subtopic: string;
  difficulty: QuestionDifficulty;
  type: "MCQ" | "CODE";
  options: string[];
  correctAnswer?: number | null;
  hasVerifiedAnswer: boolean;
  explanation?: string | null;
  role?: string | null;
  round?: string | null;
  year?: number | null;
  evidenceType: EvidenceType;
  company: string;
  companyMatch: CompanyMatchConfidence;
  isUncertain: boolean;
  rawSnippet?: string | null;
}

export interface ScrapeExtractionResult {
  url: string;
  domain: string;
  pageTitle: string;
  httpStatus: number;
  extractedCount: number;
  questions: ExtractedQuestionCandidate[];
  error?: string;
}
