import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { z } from "zod";
import { rejectResearchItem } from "@/lib/placement/placementResearchDb";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const rejectSchema = z.object({
  reason: z.string().optional().default("Rejected by administrator review"),
});

/**
 * POST /api/admin/placement/research/items/[id]/reject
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
    let reason = "Rejected by administrator";

    try {
      const body = await req.json();
      const parsed = rejectSchema.safeParse(body);
      if (parsed.success && parsed.data.reason) {
        reason = parsed.data.reason;
      }
    } catch {}

    const result = await rejectResearchItem(
      id,
      reason,
      session.user.name || session.user.email || "Administrator"
    );

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Research item marked as REJECTED",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to reject research item" },
      { status: 500 }
    );
  }
}
