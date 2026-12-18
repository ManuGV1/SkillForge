import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { approveResearchItem } from "@/lib/placement/placementResearchDb";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/admin/placement/research/items/[id]/approve
 * Approves a staged research item and publishes it into the live Placement Question Bank.
 */
export async function POST(req: Request, { params }: RouteParams) {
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
    const result = await approveResearchItem(id, session.user.name || session.user.email || "Administrator");

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Question approved and published to live Placement Question Bank!",
      data: {
        publishedQuestionId: result.publishedQuestionId,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to approve research item" },
      { status: 500 }
    );
  }
}
