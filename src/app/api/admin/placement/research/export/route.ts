import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { exportResearchItems } from "@/lib/placement/placementResearchDb";

/**
 * GET /api/admin/placement/research/export
 * Query params: format ("csv" | "json"), status, category, companyMatch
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
    const format = searchParams.get("format") === "json" ? "json" : "csv";
    const company = searchParams.get("company") || "ALL";
    const status = searchParams.get("status") || "ALL";
    const category = searchParams.get("category") || "all";
    const companyMatch = searchParams.get("companyMatch") || "ALL";

    const content = await exportResearchItems(format, { company, status, category, companyMatch });

    const timestamp = new Date().toISOString().split("T")[0];
    const companyPrefix = company !== "ALL" ? company.toLowerCase().replace(/[^a-z0-9]/g, "-") : "all-companies";
    const filename = `placement-research-${companyPrefix}-${timestamp}.${format}`;

    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to export research records" },
      { status: 500 }
    );
  }
}
