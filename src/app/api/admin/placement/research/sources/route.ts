import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { z } from "zod";
import {
  getResearchSources,
  addResearchSource,
  deleteResearchSource,
  getResearchStats,
} from "@/lib/placement/placementResearchDb";

const addSourceSchema = z.object({
  url: z.string().url("A valid public HTTP/HTTPS URL is required"),
  company: z.string().optional(),
});

/**
 * GET /api/admin/placement/research/sources
 * Lists all research source URLs and overall dashboard stats.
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
      return NextResponse.json({ success: false, error: "Forbidden: Administrator role required" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const company = searchParams.get("company") || undefined;

    const [sources, stats] = await Promise.all([
      getResearchSources({ company }),
      getResearchStats(company),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        sources,
        stats,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to load research sources" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/placement/research/sources
 * Adds a new source URL and triggers extraction.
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
      return NextResponse.json({ success: false, error: "Forbidden: Administrator role required" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = addSourceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await addResearchSource(parsed.data.url, parsed.data.company);

    return NextResponse.json({
      success: true,
      message: `Extracted ${result.extractedCount} candidate questions from source. Staged as PENDING REVIEW.`,
      data: result,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to process research source" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/placement/research/sources?id=...
 */
export async function DELETE(req: Request) {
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
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Source ID is required" }, { status: 400 });
    }

    await deleteResearchSource(id);

    return NextResponse.json({
      success: true,
      message: "Research source removed successfully",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to remove research source" },
      { status: 500 }
    );
  }
}
