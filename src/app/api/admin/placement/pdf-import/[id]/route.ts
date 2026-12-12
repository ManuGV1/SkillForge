import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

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
 * PATCH /api/admin/placement/pdf-import/[id]
 * Edits an extracted PDF question item, and optionally approves/publishes or rejects it.
 */
export async function PATCH(req: Request, { params }: RouteParams) {
  const authCheck = await requireAdminSession();
  if (authCheck.error) return authCheck.error;
  const adminName =
    authCheck.session!.user.name || authCheck.session!.user.email || "Administrator";

  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await db.placementResearchItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Extracted question item not found" },
        { status: 404 }
      );
    }

    const updatedOptions = Array.isArray(body?.options)
      ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
      : existing.options;

    const updatedCorrectAnswer =
      body?.correctAnswer === null
        ? null
        : typeof body?.correctAnswer === "number"
        ? body.correctAnswer
        : existing.correctAnswer;

    const hasVerifiedAnswer =
      updatedCorrectAnswer !== null &&
      updatedCorrectAnswer >= 0 &&
      (existing.type === "CODE" || updatedCorrectAnswer < updatedOptions.length);

    const updated = await db.placementResearchItem.update({
      where: { id },
      data: {
        title: typeof body?.title === "string" ? body.title.trim() : existing.title,
        description:
          typeof body?.description === "string"
            ? body.description.trim()
            : existing.description,
        company: typeof body?.company === "string" ? body.company.trim() : existing.company,
        categoryId:
          typeof body?.categoryId === "string" ? body.categoryId : existing.categoryId,
        subtopic: typeof body?.subtopic === "string" ? body.subtopic.trim() : existing.subtopic,
        difficulty:
          typeof body?.difficulty === "string" ? body.difficulty : existing.difficulty,
        type: typeof body?.type === "string" ? body.type : existing.type,
        options: updatedOptions,
        correctAnswer: updatedCorrectAnswer,
        hasVerifiedAnswer,
        explanation:
          typeof body?.explanation === "string"
            ? body.explanation.trim() || null
            : existing.explanation,
        role: typeof body?.role === "string" ? body.role.trim() || null : existing.role,
        round: typeof body?.round === "string" ? body.round.trim() || null : existing.round,
        needsManualReview:
          typeof body?.needsManualReview === "boolean"
            ? body.needsManualReview
            : !hasVerifiedAnswer || existing.hasDiagram,
        reviewNotes:
          typeof body?.reviewNotes === "string" ? body.reviewNotes : existing.reviewNotes,
      },
    });

    if (body?.action === "approve" || body?.action === "publish") {
      if (updated.publishedQuestionId) {
        return NextResponse.json(
          { success: false, error: "Question is already published" },
          { status: 400 }
        );
      }
      if (updated.correctAnswer === null || updated.correctAnswer === undefined) {
        return NextResponse.json(
          {
            success: false,
            error: "Cannot publish without a verified correct answer. Please select an answer first.",
          },
          { status: 400 }
        );
      }
      if (updated.type === "MCQ" && updated.options.length < 2) {
        return NextResponse.json(
          { success: false, error: "MCQ requires at least 2 options before publishing." },
          { status: 400 }
        );
      }

      const published = await db.placementQuestion.create({
        data: {
          categoryId: updated.categoryId,
          subtopic: updated.subtopic,
          title: updated.title,
          description: updated.description,
          difficulty: updated.difficulty,
          type: updated.type,
          options: updated.options,
          correctAnswer: updated.correctAnswer,
          explanation:
            updated.explanation ||
            "Verified by administrator from uploaded company question paper.",
          companies: [updated.company],
          role: updated.role,
          round: updated.round,
          year: updated.year,
          sourceUrl: updated.sourceUrl,
          evidenceType: updated.evidenceType,
          isApproved: true,
          isPractice: false,
          isActive: true,
          sourcePdfName: updated.pageTitle,
          sourcePage: updated.pageNumber,
          approvedBy: adminName,
          approvedAt: new Date(),
        },
      });

      const approvedItem = await db.placementResearchItem.update({
        where: { id },
        data: {
          status: "APPROVED",
          publishedQuestionId: published.id,
          reviewedBy: adminName,
          reviewedAt: new Date(),
          needsManualReview: false,
        },
      });

      return NextResponse.json({
        success: true,
        data: { item: approvedItem, publishedQuestionId: published.id },
      });
    }

    if (body?.action === "reject") {
      const rejectedItem = await db.placementResearchItem.update({
        where: { id },
        data: {
          status: "REJECTED",
          reviewedBy: adminName,
          reviewedAt: new Date(),
          rejectionReason:
            typeof body?.rejectionReason === "string" && body.rejectionReason.trim()
              ? body.rejectionReason.trim()
              : "Rejected by administrator",
        },
      });
      return NextResponse.json({ success: true, data: { item: rejectedItem } });
    }

    return NextResponse.json({ success: true, data: { item: updated } });
  } catch (err) {
    console.error("[PATCH /api/admin/placement/pdf-import/[id]] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to update extracted item" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/placement/pdf-import/[id]
 * Deletes a staged PDF item or an uploaded PDF source document.
 */
export async function DELETE(req: Request, { params }: RouteParams) {
  const authCheck = await requireAdminSession();
  if (authCheck.error) return authCheck.error;

  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const target = searchParams.get("target") || "item";

    if (target === "source") {
      const source = await db.placementResearchSource.findUnique({ where: { id } });
      if (!source) {
        return NextResponse.json({ success: false, error: "Document not found" }, { status: 404 });
      }
      await db.placementResearchItem.deleteMany({ where: { sourceId: id } });
      await db.placementResearchSource.delete({ where: { id } });
      return NextResponse.json({ success: true, message: "Uploaded PDF document deleted" });
    }

    const item = await db.placementResearchItem.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ success: false, error: "Item not found" }, { status: 404 });
    }
    await db.placementResearchItem.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Extracted item deleted" });
  } catch (err) {
    console.error("[DELETE /api/admin/placement/pdf-import/[id]] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to delete record" },
      { status: 500 }
    );
  }
}
