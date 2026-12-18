import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  extractQuestionsFromPdfPages,
  findDuplicateCandidate,
  PdfPageInput,
} from "@/lib/placement/placementPdfExtractor";
import { classifyPlacementQuestionsWithAi } from "@/lib/placement/placementAiClassifier";

export const runtime = "nodejs";
export const maxDuration = 60;

async function requireAdminSession() {
  let session = null;
  try {
    session = await auth();
  } catch {
    session = null;
  }

  if (!session?.user) {
    return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  }

  const role = session.user.role?.toUpperCase();
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    return {
      error: NextResponse.json(
        { success: false, error: "Forbidden. Admin or Super Admin access required." },
        { status: 403 }
      ),
    };
  }

  return { session };
}

/**
 * GET /api/admin/placement/pdf-import
 * Lists uploaded PDF documents and their staged extracted questions.
 */
export async function GET(req: Request) {
  const authCheck = await requireAdminSession();
  if (authCheck.error) return authCheck.error;

  try {
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");
    const companyFilter = searchParams.get("company");
    const sourceIdFilter = searchParams.get("sourceId");

    const sources = await db.placementResearchSource.findMany({
      where: {
        OR: [{ sourceType: "PDF" }, { domain: "pdf-upload" }],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const itemWhere: Record<string, unknown> = {
      source: {
        OR: [{ sourceType: "PDF" }, { domain: "pdf-upload" }],
      },
    };
    if (statusFilter && statusFilter !== "ALL") itemWhere.status = statusFilter;
    if (companyFilter && companyFilter !== "ALL") itemWhere.company = companyFilter;
    if (sourceIdFilter && sourceIdFilter !== "ALL") itemWhere.sourceId = sourceIdFilter;

    const items = await db.placementResearchItem.findMany({
      where: itemWhere,
      orderBy: [{ pageNumber: "asc" }, { createdAt: "desc" }],
      take: 250,
    });

    return NextResponse.json({
      success: true,
      data: { sources, items },
    });
  } catch (err) {
    console.error("[GET /api/admin/placement/pdf-import] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load PDF import records" },
      { status: 500 }
    );
  }
}

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

async function extractPagesOnServer(buffer: Buffer): Promise<{
  pageCount: number;
  pages: PdfPageInput[];
}> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
  });
  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;
  const pages: PdfPageInput[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const rawText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    let hasDiagram = false;
    try {
      const ops = await page.getOperatorList();
      const OPS = pdfjs.OPS;
      if (ops?.fnArray) {
        hasDiagram = ops.fnArray.some(
          (fn: number) =>
            fn === OPS.paintImageXObject ||
            fn === OPS.paintInlineImageXObject ||
            fn === OPS.paintImageMaskXObject
        );
      }
    } catch {
      hasDiagram = false;
    }

    pages.push({
      pageNumber: pageNum,
      text: rawText,
      usedOcr: false,
      ocrConfidence: null,
      hasDiagram: hasDiagram || rawText.length < 25,
      ocrError:
        rawText.length < 25
          ? "Scanned/image page detected on server fallback (run browser OCR or transcribe manually)."
          : null,
    });
  }

  return { pageCount, pages };
}

/**
 * POST /api/admin/placement/pdf-import
 * Handles:
 *  - multipart/form-data direct .pdf upload (server-side extraction fallback)
 *  - action: "extract" -> saves uploaded PDF source & extracts questions into PENDING review
 *  - action: "batch-approve" -> approves & publishes selected items to PlacementQuestion
 *  - action: "batch-reject" -> rejects selected items
 */
export async function POST(req: Request) {
  const authCheck = await requireAdminSession();
  if (authCheck.error) return authCheck.error;
  const adminName =
    authCheck.session!.user.name || authCheck.session!.user.email || "Administrator";

  try {
    const contentType = req.headers.get("content-type") || "";
    let action = "extract";
    let fileName = "";
    let selectedCompany = "";
    let pages: PdfPageInput[] = [];
    let pageCount = 0;
    let body: Record<string, unknown> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      selectedCompany = String(formData.get("selectedCompany") || "").trim();

      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: "No PDF file was provided in upload." },
          { status: 400 }
        );
      }
      if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
        return NextResponse.json(
          { success: false, error: "Only .pdf files are supported." },
          { status: 400 }
        );
      }
      if (file.size === 0) {
        return NextResponse.json(
          { success: false, error: "Uploaded PDF file is empty (0 bytes)." },
          { status: 400 }
        );
      }
      if (file.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { success: false, error: "PDF exceeds the 25 MB upload size limit." },
          { status: 400 }
        );
      }

      fileName = file.name;
      const buf = Buffer.from(await file.arrayBuffer());
      const serverExtracted = await extractPagesOnServer(buf);
      pageCount = serverExtracted.pageCount;
      pages = serverExtracted.pages;
    } else {
      body = await req.json();
      action = typeof body?.action === "string" ? body.action : "extract";
      fileName = typeof body?.fileName === "string" ? body.fileName.trim() : "";
      selectedCompany =
        typeof body?.selectedCompany === "string" ? body.selectedCompany.trim() : "";
      pages = Array.isArray(body?.pages) ? (body.pages as PdfPageInput[]) : [];
      pageCount = Number(body?.pageCount) || pages.length;
    }

    if (action === "extract") {
      if (!fileName || !selectedCompany || pages.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: "fileName, selectedCompany, and at least one extracted PDF page are required.",
          },
          { status: 400 }
        );
      }

      const uniqueUrl = `pdf://${Date.now()}/${encodeURIComponent(fileName)}`;
      const source = await db.placementResearchSource.create({
        data: {
          url: uniqueUrl,
          domain: "pdf-upload",
          title: fileName,
          company: selectedCompany,
          status: "PROCESSING",
          sourceType: "PDF",
          pageCount,
          uploadedBy: adminName,
        },
      });

      const candidates = extractQuestionsFromPdfPages({
        pages,
        selectedCompany,
        fileName,
      });

      const aiClassified = await classifyPlacementQuestionsWithAi(
        candidates.map((cand) => ({
          title: cand.title,
          description: cand.description,
          options: cand.options,
          company: cand.company,
          companyMatch: cand.companyMatch,
          isUncertain: cand.isUncertain,
          categoryId: cand.categoryId,
          subtopic: cand.subtopic,
          difficulty: cand.difficulty,
          round: cand.round,
          preserveCompanyOverride: cand.company.toLowerCase() !== selectedCompany.toLowerCase(),
        })),
        { contextCompany: selectedCompany }
      );

      // Load existing corpus for duplicate checking
      const [existingQuestions, existingItems] = await Promise.all([
        db.placementQuestion.findMany({
          select: { id: true, title: true, description: true },
        }),
        db.placementResearchItem.findMany({
          select: { id: true, title: true, description: true },
          take: 500,
        }),
      ]);
      const corpus = [...existingQuestions, ...existingItems];

      const createdItems = [];
      for (let idx = 0; idx < candidates.length; idx++) {
        const cand = candidates[idx];
        const classified = aiClassified[idx];
        const dup = findDuplicateCandidate(`${cand.title} ${cand.description}`, corpus);
        const created = await db.placementResearchItem.create({
          data: {
            sourceId: source.id,
            sourceUrl: uniqueUrl,
            pageTitle: fileName,
            company: classified?.company ?? cand.company,
            companyMatch: classified?.companyMatch ?? cand.companyMatch,
            isUncertain: classified?.isUncertain ?? cand.isUncertain,
            role: cand.role,
            round: classified?.round ?? cand.round,
            evidenceType: "CANDIDATE_REPORTED",
            categoryId: classified?.categoryId ?? cand.categoryId,
            subtopic: classified?.subtopic ?? cand.subtopic,
            title: cand.title,
            description: cand.description,
            difficulty: classified?.difficulty ?? cand.difficulty,
            type: cand.type,
            options: cand.options,
            correctAnswer: cand.correctAnswer,
            hasVerifiedAnswer: cand.hasVerifiedAnswer,
            explanation: cand.explanation,
            status: "PENDING",
            isDuplicate: dup.isDuplicate,
            duplicateOfId: dup.duplicateOfId,
            duplicateOfTitle: dup.duplicateOfTitle,
            similarityScore: dup.similarityScore,
            rawSnippet: cand.rawSnippet,
            pageNumber: cand.pageNumber,
            ocrConfidence: cand.ocrConfidence,
            hasDiagram: cand.hasDiagram,
            needsManualReview: cand.needsManualReview,
            reviewNotes: cand.reviewNotes,
          },
        });
        createdItems.push(created);
        corpus.push({ id: created.id, title: created.title, description: created.description });
      }

      const updatedSource = await db.placementResearchSource.update({
        where: { id: source.id },
        data: {
          status: "COMPLETED",
          itemCount: createdItems.length,
          extractedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        data: {
          source: updatedSource,
          items: createdItems,
          extractedCount: createdItems.length,
        },
      });
    }

    if (action === "batch-approve") {
      const ids: string[] = Array.isArray(body?.ids) ? body.ids : [];
      if (ids.length === 0) {
        return NextResponse.json({ success: false, error: "No item IDs provided" }, { status: 400 });
      }

      const items = await db.placementResearchItem.findMany({
        where: { id: { in: ids } },
      });

      let publishedCount = 0;
      const skipped: Array<{ id: string; reason: string }> = [];

      for (const item of items) {
        if (item.publishedQuestionId) {
          skipped.push({ id: item.id, reason: "Already published" });
          continue;
        }
        if (item.correctAnswer === null || item.correctAnswer === undefined) {
          skipped.push({ id: item.id, reason: "Missing verified correct answer" });
          continue;
        }
        if (item.type === "MCQ" && item.options.length < 2) {
          skipped.push({ id: item.id, reason: "Insufficient options" });
          continue;
        }

        const published = await db.placementQuestion.create({
          data: {
            categoryId: item.categoryId,
            subtopic: item.subtopic,
            title: item.title,
            description: item.description,
            difficulty: item.difficulty,
            type: item.type,
            options: item.options,
            correctAnswer: item.correctAnswer,
            explanation:
              item.explanation ||
              "Verified by administrator from uploaded company question paper.",
            companies: [item.company],
            role: item.role,
            round: item.round,
            year: item.year,
            sourceUrl: item.sourceUrl,
            evidenceType: item.evidenceType,
            isApproved: true,
            isPractice: false,
            isActive: true,
            sourcePdfName: item.pageTitle,
            sourcePage: item.pageNumber,
            approvedBy: adminName,
            approvedAt: new Date(),
          },
        });

        await db.placementResearchItem.update({
          where: { id: item.id },
          data: {
            status: "APPROVED",
            publishedQuestionId: published.id,
            reviewedBy: adminName,
            reviewedAt: new Date(),
            needsManualReview: false,
          },
        });

        publishedCount += 1;
      }

      return NextResponse.json({
        success: true,
        data: { publishedCount, skipped },
      });
    }

    if (action === "batch-reject") {
      const ids: string[] = Array.isArray(body?.ids) ? body.ids : [];
      const reason =
        typeof body?.reason === "string" && body.reason.trim()
          ? body.reason.trim()
          : "Rejected during admin PDF review";
      if (ids.length === 0) {
        return NextResponse.json({ success: false, error: "No item IDs provided" }, { status: 400 });
      }

      await db.placementResearchItem.updateMany({
        where: { id: { in: ids } },
        data: {
          status: "REJECTED",
          reviewedBy: adminName,
          reviewedAt: new Date(),
          rejectionReason: reason,
        },
      });

      return NextResponse.json({ success: true, data: { rejectedCount: ids.length } });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/admin/placement/pdf-import] error:", err);
    const message =
      err instanceof Error && err.message
        ? `PDF import failed: ${err.message}`
        : "PDF import processing failed";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
