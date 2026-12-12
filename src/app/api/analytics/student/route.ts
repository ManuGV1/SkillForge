import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getStudentAnalytics } from "@/lib/analytics/studentAnalytics";

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const report = await getStudentAnalytics(session.user.id);

    return NextResponse.json({
      success: true,
      data: report,
    });
  } catch (err) {
    console.error("[api/analytics/student] error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to compute student analytics" },
      { status: 500 }
    );
  }
}
