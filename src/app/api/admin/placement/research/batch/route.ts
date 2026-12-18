import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { z } from "zod";
import {
  batchApproveResearchItems,
  batchRejectResearchItems,
} from "@/lib/placement/placementResearchDb";

const batchSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  itemIds: z.array(z.string()).min(1, "At least one item ID is required"),
  reason: z.string().optional(),
});

/**
 * POST /api/admin/placement/research/batch
 */
export async function POST(req: Request) {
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

    const body = await req.json();
    const parsed = batchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, itemIds, reason } = parsed.data;
    const adminUser = session.user.name || session.user.email || "Administrator";

    if (action === "APPROVE") {
      const result = await batchApproveResearchItems(itemIds, adminUser);
      return NextResponse.json({
        success: true,
        message: `Approved ${result.approvedCount} of ${itemIds.length} items to live bank.`,
        data: result,
      });
    } else {
      const result = await batchRejectResearchItems(itemIds, reason, adminUser);
      return NextResponse.json({
        success: true,
        message: `Rejected ${result.rejectedCount} items.`,
        data: result,
      });
    }
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to execute batch action" },
      { status: 500 }
    );
  }
}
