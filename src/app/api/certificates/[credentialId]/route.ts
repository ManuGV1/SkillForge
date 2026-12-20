import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPublicCertificateByCredentialId } from "@/lib/certificates/certificateService";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ credentialId: string }> }
) {
  try {
    const { credentialId } = await params;
    const cert = await getPublicCertificateByCredentialId(
      credentialId,
      req.nextUrl.origin
    );

    if (!cert) {
      return NextResponse.json(
        { success: false, error: "Certificate not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      certificate: {
        credentialId: cert.credentialId,
        studentName: cert.studentName,
        courseName: cert.courseName,
        achievementText: cert.achievementText,
        completionDate: cert.completionDate,
        progressPercent: cert.progressPercent,
        assessmentResult: cert.assessmentResult,
        durationLabel: cert.durationLabel,
        issuingAuthority: cert.issuingAuthority,
        issueDate: cert.issueDate,
        verificationUrl: cert.verificationUrl,
        status: cert.status,
        revokedAt: cert.revokedAt,
        revocationReason: cert.revocationReason,
        qrDataUrl: cert.qrDataUrl,
      },
    });
  } catch (err) {
    console.error("[GET /api/certificates/[credentialId]]", err);
    return NextResponse.json(
      { success: false, error: "Failed to verify certificate." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ credentialId: string }> }
) {
  try {
    const session = await auth();
    const role = session?.user?.role?.toUpperCase();
    if (!session?.user?.id || (role !== "ADMIN" && role !== "SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Admin access required." },
        { status: 403 }
      );
    }

    const { credentialId } = await params;
    const body = (await req.json().catch(() => null)) as {
      status?: string;
      revocationReason?: string;
    } | null;

    const nextStatus = body?.status?.toUpperCase();
    if (nextStatus !== "VALID" && nextStatus !== "REVOKED") {
      return NextResponse.json(
        { success: false, error: "status must be VALID or REVOKED." },
        { status: 400 }
      );
    }

    const existing = await db.certificate.findUnique({
      where: { credentialId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Certificate not found." },
        { status: 404 }
      );
    }

    const updated = await db.certificate.update({
      where: { credentialId },
      data: {
        status: nextStatus,
        revokedAt: nextStatus === "REVOKED" ? new Date() : null,
        revocationReason:
          nextStatus === "REVOKED"
            ? (body?.revocationReason?.trim() || "Revoked by SkillForge administrator")
            : null,
      },
    });

    return NextResponse.json({
      success: true,
      credentialId: updated.credentialId,
      status: updated.status,
      revokedAt: updated.revokedAt,
      revocationReason: updated.revocationReason,
    });
  } catch (err) {
    console.error("[PATCH /api/certificates/[credentialId]]", err);
    return NextResponse.json(
      { success: false, error: "Failed to update certificate status." },
      { status: 500 }
    );
  }
}
