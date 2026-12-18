import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { z } from "zod";
import {
  getResearchItemById,
  updateResearchItem,
} from "@/lib/placement/placementResearchDb";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const updateItemSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(5).optional(),
  categoryId: z
    .enum([
      "quantitative-aptitude",
      "logical-reasoning",
      "verbal-ability",
      "dsa-coding",
      "technical-fundamentals",
      "hr-interview",
    ])
    .optional(),
  subtopic: z.string().min(2).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  type: z.enum(["MCQ", "CODE"]).optional(),
  options: z.array(z.string()).optional(),
  correctAnswer: z.number().nullable().optional(),
  hasVerifiedAnswer: z.boolean().optional(),
  explanation: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  round: z.string().nullable().optional(),
  year: z.number().nullable().optional(),
  evidenceType: z.enum(["CANDIDATE_REPORTED", "SYLLABUS_ALIGNED", "SKILLFORGE_PRACTICE"]).optional(),
  companyMatch: z.enum(["EXACT", "CONFIDENT", "UNCERTAIN"]).optional(),
  isUncertain: z.boolean().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  rejectionReason: z.string().nullable().optional(),
});

/**
 * GET /api/admin/placement/research/items/[id]
 */
export async function GET(req: Request, { params }: RouteParams) {
  try {
    let session = null;
    try {
      session = await auth();
    } catch {
      session = null;
    }

    if (!session?.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const currentRole = session.user.role?.toUpperCase();
    if (currentRole !== "ADMIN" && currentRole !== "SUPER_ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const item = await getResearchItemById(id);

    if (!item) {
      return NextResponse.json({ success: false, error: "Research item not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: item });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to load item" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/placement/research/items/[id]
 */
export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    let session = null;
    try {
      session = await auth();
    } catch {
      session = null;
    }

    if (!session?.user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const currentRole = session.user.role?.toUpperCase();
    if (currentRole !== "ADMIN" && currentRole !== "SUPER_ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = updateItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateResearchItem(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Research item updated successfully",
      data: updated,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to update item" },
      { status: 500 }
    );
  }
}
