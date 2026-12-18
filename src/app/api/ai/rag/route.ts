import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getAiProviderConfigSummary } from "@/lib/ai/aiProvider";
import {
  generateGroundedRagAnswer,
  getRagIndexStats,
  ingestDocumentToRag,
  reindexRagEmbeddings,
  syncApprovedKnowledgeBaseToRag,
  type DocumentPageInput,
  type IngestDocumentInput,
} from "@/lib/ai/ragPipeline";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_SOURCE_TYPES = new Set<IngestDocumentInput["sourceType"]>([
  "COMPANY_PROFILE",
  "PLACEMENT_QUESTION",
  "GENERAL_APTITUDE",
  "DSA_PROBLEM",
  "PDF_DOCUMENT",
  "WEB_ARTICLE",
  "CUSTOM",
]);

function isAdminRole(role?: string | null): boolean {
  const normalized = role?.toUpperCase();
  return normalized === "ADMIN" || normalized === "SUPER_ADMIN";
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const [stats, providers] = await Promise.all([
      getRagIndexStats(),
      Promise.resolve(getAiProviderConfigSummary()),
    ]);

    return NextResponse.json({
      success: true,
      stats,
      providers,
      gemini: providers.gemini,
    });
  } catch (error) {
    console.error("[api/ai/rag GET]", error);
    return NextResponse.json(
      { success: false, error: "Failed to inspect RAG index status." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const action = typeof body.action === "string" ? body.action.toLowerCase() : "query";

    if (action === "query") {
      const query = typeof body.query === "string" ? body.query.trim() : "";
      if (!query) {
        return NextResponse.json({ success: false, error: "Query is required." }, { status: 400 });
      }
      if (query.length > 1000) {
        return NextResponse.json(
          { success: false, error: "Query exceeds maximum length of 1000 characters." },
          { status: 400 }
        );
      }

      const company = typeof body.company === "string" ? body.company.trim() : undefined;
      const rawTopK = typeof body.topK === "number" ? body.topK : 5;
      const topK = Math.min(10, Math.max(1, Math.floor(rawTopK)));

      const result = await generateGroundedRagAnswer(query, { company, topK });
      return NextResponse.json({
        success: true,
        ...result,
      });
    }

    if (action === "sync") {
      if (!isAdminRole(session.user.role)) {
        return NextResponse.json(
          { success: false, error: "Forbidden. Admin or Super Admin access required." },
          { status: 403 }
        );
      }

      const summary = await syncApprovedKnowledgeBaseToRag();
      return NextResponse.json({
        success: true,
        action: "sync",
        ...summary,
      });
    }

    if (action === "ingest") {
      if (!isAdminRole(session.user.role)) {
        return NextResponse.json(
          { success: false, error: "Forbidden. Admin or Super Admin access required." },
          { status: 403 }
        );
      }

      const sourceKey = typeof body.sourceKey === "string" ? body.sourceKey.trim() : "";
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const rawSourceType =
        typeof body.sourceType === "string" ? body.sourceType.toUpperCase() : "CUSTOM";
      const sourceType = ALLOWED_SOURCE_TYPES.has(rawSourceType as IngestDocumentInput["sourceType"])
        ? (rawSourceType as IngestDocumentInput["sourceType"])
        : "CUSTOM";

      if (!sourceKey || !title) {
        return NextResponse.json(
          { success: false, error: "sourceKey and title are required." },
          { status: 400 }
        );
      }

      const rawPages = Array.isArray(body.pages) ? body.pages : [];
      const pages: DocumentPageInput[] = rawPages
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
        .map((p) => ({
          pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : null,
          text: typeof p.text === "string" ? p.text : "",
        }))
        .filter((p) => p.text.trim().length > 0);

      if (pages.length === 0) {
        return NextResponse.json(
          { success: false, error: "At least one non-empty page is required." },
          { status: 400 }
        );
      }

      const result = await ingestDocumentToRag({
        sourceKey,
        sourceType,
        title,
        company: typeof body.company === "string" ? body.company.trim() : null,
        sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : null,
        sourcePdfName: typeof body.sourcePdfName === "string" ? body.sourcePdfName.trim() : null,
        pageNumber: typeof body.pageNumber === "number" ? body.pageNumber : null,
        isApproved: body.isApproved === true,
        metadata:
          body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
            ? (body.metadata as Record<string, unknown>)
            : undefined,
        pages,
      });

      return NextResponse.json({
        success: true,
        action: "ingest",
        ...result,
      });
    }

    if (action === "reindex") {
      if (!isAdminRole(session.user.role)) {
        return NextResponse.json(
          { success: false, error: "Forbidden. Admin or Super Admin access required." },
          { status: 403 }
        );
      }

      const limit = typeof body.limit === "number" ? body.limit : 100;
      const result = await reindexRagEmbeddings({ limit });
      return NextResponse.json({
        success: true,
        action: "reindex",
        ...result,
      });
    }

    return NextResponse.json(
      { success: false, error: `Unsupported action "${action}". Use query, sync, ingest, or reindex.` },
      { status: 400 }
    );
  } catch (error) {
    console.error("[api/ai/rag POST]", error);
    return NextResponse.json(
      { success: false, error: "RAG operation failed." },
      { status: 500 }
    );
  }
}
