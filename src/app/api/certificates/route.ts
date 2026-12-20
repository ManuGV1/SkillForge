import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  evaluateCertificateEligibility,
  getUserCertificates,
  issueCertificateForUser,
} from "@/lib/certificates/certificateService";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const origin = req.nextUrl.origin;
    const [certificates, eligibility] = await Promise.all([
      getUserCertificates(session.user.id, origin),
      evaluateCertificateEligibility(session.user.id, origin),
    ]);

    return NextResponse.json({
      success: true,
      certificates,
      eligibility,
    });
  } catch (err) {
    console.error("[GET /api/certificates]", err);
    return NextResponse.json(
      { success: false, error: "Failed to load certificates." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const origin = req.nextUrl.origin;
    const result = await issueCertificateForUser(session.user.id, origin);

    return NextResponse.json(
      {
        success: true,
        created: result.created,
        certificate: result.certificate,
      },
      { status: result.created ? 201 : 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not issue certificate.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
