import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { getPublicCertificateByCredentialId } from "@/lib/certificates/certificateService";
import { CertificateCard } from "@/components/certificates/CertificateCard";

export const metadata = {
  title: "Verify Credential | SkillForge",
  description:
    "Publicly verify the authenticity and status of a SkillForge Certificate of Completion.",
};

export const dynamic = "force-dynamic";

function formatReadableDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ credentialId: string }>;
}) {
  const { credentialId } = await params;
  const decodedId = decodeURIComponent(credentialId);
  const certificate = await getPublicCertificateByCredentialId(decodedId);

  if (!certificate) {
    return (
      <main className="min-h-[calc(100vh-4.5rem)] bg-bg-base py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-sm border border-border-sharp bg-bg-surface p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-400">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-red-400">
              VERIFICATION FAILED
            </span>
            <h1 className="font-display text-2xl font-extrabold text-text-main">
              Certificate Not Found
            </h1>
            <p className="font-sans text-sm text-text-dim">
              No SkillForge credential matching{" "}
              <code className="font-mono text-text-main">{decodedId}</code>{" "}
              was found in our registry.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-sm bg-primary px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-wider text-bg-base hover:bg-primary-dim transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to SkillForge
          </Link>
        </div>
      </main>
    );
  }

  const isRevoked = certificate.status.toUpperCase() === "REVOKED";

  return (
    <main className="min-h-[calc(100vh-4.5rem)] bg-bg-base py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-text-sub hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            SkillForge Home
          </Link>

          <span className="font-mono text-xs text-text-sub">
            Credential ID:{" "}
            <strong className="text-text-main">
              {certificate.credentialId}
            </strong>
          </span>
        </div>

        {/* Public Verification Status Card */}
        <section
          className={`no-print rounded-sm border p-5 sm:p-6 space-y-4 ${
            isRevoked
              ? "border-red-500/40 bg-red-500/10"
              : "border-success/40 bg-success/10"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              {isRevoked ? (
                <ShieldAlert className="h-7 w-7 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="h-7 w-7 text-success shrink-0 mt-0.5" />
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-text-main">
                    {isRevoked
                      ? "Credential Revoked"
                      : "Verified SkillForge Credential"}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider ${
                      isRevoked
                        ? "bg-red-500/20 text-red-300 border border-red-500/40"
                        : "bg-success/20 text-success border border-success/40"
                    }`}
                  >
                    {!isRevoked && <CheckCircle2 className="h-3 w-3" />}
                    {isRevoked ? "REVOKED" : "VALID"}
                  </span>
                </div>
                <p className="mt-1 font-sans text-xs sm:text-sm text-text-dim">
                  {isRevoked
                    ? certificate.revocationReason ||
                      "This certificate has been revoked by the issuing authority."
                    : `Issued by ${certificate.issuingAuthority} on ${formatReadableDate(
                        certificate.issueDate
                      )}.`}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="rounded-sm border border-border-sharp bg-bg-surface/90 p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
                Recipient
              </div>
              <div className="mt-1 font-sans text-sm font-bold text-text-main">
                {certificate.studentName}
              </div>
            </div>
            <div className="rounded-sm border border-border-sharp bg-bg-surface/90 p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
                Program / Track
              </div>
              <div className="mt-1 font-sans text-sm font-bold text-text-main">
                {certificate.courseName}
              </div>
            </div>
            <div className="rounded-sm border border-border-sharp bg-bg-surface/90 p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
                Progress &amp; Assessment
              </div>
              <div className="mt-1 font-sans text-sm font-bold text-text-main">
                {certificate.progressPercent}% • {certificate.assessmentResult}
              </div>
            </div>
            <div className="rounded-sm border border-border-sharp bg-bg-surface/90 p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
                Completion &amp; Duration
              </div>
              <div className="mt-1 font-sans text-sm font-bold text-text-main">
                {formatReadableDate(certificate.completionDate)} •{" "}
                {certificate.durationLabel}
              </div>
            </div>
          </div>
        </section>

        {/* Certificate Render */}
        <CertificateCard certificate={certificate} />
      </div>
    </main>
  );
}
