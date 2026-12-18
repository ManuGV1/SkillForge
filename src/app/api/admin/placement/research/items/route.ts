import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getResearchItems } from "@/lib/placement/placementResearchDb";

/**
 * GET /api/admin/placement/research/items
 * Query params: status, category, companyMatch, duplicate, search
 */
export async function GET(req: Request) {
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

    const { searchParams } = new URL(req.url);
    const company = searchParams.get("company") || "ALL";
    const status = searchParams.get("status") || "ALL";
    const category = searchParams.get("category") || "all";
    const companyMatch = searchParams.get("companyMatch") || "ALL";
    const duplicate = searchParams.get("duplicate") || "ALL";
    const search = searchParams.get("search") || "";

    const items = await getResearchItems({
      company,
      status,
      category,
      companyMatch,
      duplicate,
      search,
    });

    return NextResponse.json({
      success: true,
      data: {
        items,
        total: items.length,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to load research items" },
      { status: 500 }
    );
  }
}
