"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  CertificateEligibilityReport,
  CertificateRecordDto,
} from "@/lib/certificates/certificateService";
import { downloadCertificatePdf } from "@/lib/certificates/certificatePdf";
import { CertificateCard } from "@/components/certificates/CertificateCard";

export default function CertificatesClient({
  initialCertificates,
  initialEligibility,
}: {
  initialCertificates: CertificateRecordDto[];
  initialEligibility: CertificateEligibilityReport;
}) {
  const [certificates, setCertificates] =
    useState<CertificateRecordDto[]>(initialCertificates);
  const [eligibility, setEligibility] =
    useState<CertificateEligibilityReport>(initialEligibility);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialCertificates[0]?.id ?? null
  );
  const [issuing, setIssuing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedCert =
    certificates.find((c) => c.id === selectedId) ?? certificates[0] ?? null;

  const handleIssueCertificate = async () => {
    setError(null);
    setStatusMessage(null);
    setIssuing(true);
    try {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as {
        success?: boolean;
        created?: boolean;
        certificate?: CertificateRecordDto;
        error?: string;
      };

      if (!res.ok || !data.success || !data.certificate) {
        setError(data.error || "Could not issue certificate.");
        return;
      }

      const issued = data.certificate;
      setCertificates((prev) => {
        const exists = prev.some((c) => c.id === issued.id);
        return exists ? prev : [issued, ...prev];
      });
      setEligibility((prev) => ({ ...prev, existingCertificate: issued }));
      setSelectedId(issued.id);
      setStatusMessage(
        data.created
          ? `Certificate ${issued.credentialId} issued and saved to your account.`
          : `Certificate ${issued.credentialId} is already issued for this track.`
      );
    } catch {
      setError("Network error while issuing certificate. Please try again.");
    } finally {
      setIssuing(false);
    }
  };

  const handleDownloadPdf = async (cert: CertificateRecordDto) => {
    setError(null);
    setDownloadingId(cert.id);
    try {
      await downloadCertificatePdf(cert);
    } catch {
      setError("Could not generate PDF. Please try printing instead.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="no-print border-b border-border-sharp pb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
            CREDENTIALS PORTAL
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-text-main">
            Certificates &amp; Verification
          </h1>
          <p className="font-sans text-sm text-text-dim max-w-2xl">
            Earn verified SkillForge completion certificates after completing
            100% of your career track and passing your skill assessments.
          </p>
        </div>

        <Link
          href="/roadmap"
          className="inline-flex items-center gap-2 rounded-sm border border-border-sharp bg-bg-surface px-4 py-2 font-sans text-xs font-semibold text-text-main hover:border-primary/50 hover:text-primary transition-colors self-start sm:self-auto"
        >
          View Learning Roadmap
        </Link>
      </div>

      {/* Eligibility & Issuance Panel */}
      <section className="no-print rounded-sm border border-border-sharp bg-bg-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-primary" />
              <h2 className="font-display text-base font-bold text-text-main">
                Active Track Eligibility:{" "}
                <span className="text-primary">
                  {eligibility.courseName ?? "No Track Selected"}
                </span>
              </h2>
            </div>
            <p className="font-sans text-xs text-text-dim">
              Certificates are issued strictly after verified curriculum
              completion and assessment qualification.
            </p>
          </div>

          {eligibility.existingCertificate ? (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-success/30 bg-success/10 px-3 py-1.5 font-mono text-xs font-semibold text-success self-start lg:self-auto">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Issued: {eligibility.existingCertificate.credentialId}
            </span>
          ) : (
            <button
              type="button"
              disabled={!eligibility.eligible || issuing}
              onClick={handleIssueCertificate}
              className="inline-flex items-center justify-center gap-2 rounded-sm bg-primary px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-wider text-bg-base transition-colors hover:bg-primary-dim disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer self-start lg:self-auto"
            >
              {issuing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Issuing Certificate...
                </>
              ) : (
                <>
                  <Award className="h-4 w-4" />
                  Issue Certificate
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Requirement 1: Course Completion */}
          <div className="rounded-sm border border-border-sharp bg-bg-base p-4 flex items-start gap-3">
            {eligibility.courseCompleted ? (
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="font-sans text-xs font-bold text-text-main">
                100% Roadmap Completion
              </div>
              <div className="font-mono text-xs text-text-dim">
                {eligibility.topicsCompleted} / {eligibility.topicsTotal} topics
                completed ({eligibility.progressPercent}%)
              </div>
            </div>
          </div>

          {/* Requirement 2: Assessment Result */}
          <div className="rounded-sm border border-border-sharp bg-bg-base p-4 flex items-start gap-3">
            {eligibility.assessmentPassed ? (
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="font-sans text-xs font-bold text-text-main">
                Verified Assessment Qualification
              </div>
              <div className="font-mono text-xs text-text-dim">
                {eligibility.assessmentResult}
              </div>
            </div>
          </div>
        </div>

        {eligibility.missingRequirements.length > 0 &&
          !eligibility.existingCertificate && (
            <div className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 space-y-1">
              <div className="font-semibold text-amber-300">
                Remaining Requirements:
              </div>
              <ul className="list-disc list-inside space-y-0.5">
                {eligibility.missingRequirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
          )}

        {error && (
          <div className="rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-sm border border-success/40 bg-success/10 px-4 py-2.5 text-xs text-success">
            {statusMessage}
          </div>
        )}
      </section>

      {/* Earned Certificates History & Preview */}
      {certificates.length === 0 ? (
        <section className="no-print rounded-sm border border-border-sharp bg-bg-surface p-10 text-center space-y-3">
          <Award className="h-10 w-10 text-text-sub mx-auto" />
          <h3 className="font-display text-lg font-bold text-text-main">
            No Certificates Earned Yet
          </h3>
          <p className="font-sans text-sm text-text-dim max-w-md mx-auto">
            Complete all stages in your learning roadmap and pass an assessment
            to unlock your official SkillForge Certificate of Completion.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {/* History List */}
          <section className="no-print space-y-3">
            <h2 className="font-display text-base font-bold text-text-main">
              Earned Certificates ({certificates.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {certificates.map((cert) => {
                const isSelected = selectedCert?.id === cert.id;
                const isRevoked = cert.status.toUpperCase() === "REVOKED";
                return (
                  <div
                    key={cert.id}
                    className={`rounded-sm border p-4 transition-colors ${
                      isSelected
                        ? "border-primary bg-bg-surface"
                        : "border-border-sharp bg-bg-surface/70 hover:border-border-sharp/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-sm font-bold text-text-main">
                            {cert.courseName}
                          </span>
                          <span
                            className={`rounded-sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              isRevoked
                                ? "bg-red-500/15 text-red-400 border border-red-500/30"
                                : "bg-success/15 text-success border border-success/30"
                            }`}
                          >
                            {cert.status}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-primary">
                          {cert.credentialId}
                        </div>
                        <div className="font-sans text-xs text-text-dim">
                          {cert.assessmentResult} • {cert.durationLabel}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedId(cert.id)}
                        className="rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1 text-xs font-semibold text-text-main hover:border-primary hover:text-primary cursor-pointer shrink-0"
                      >
                        {isSelected ? "Viewing" : "Preview"}
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-border-sharp/60">
                      <button
                        type="button"
                        disabled={downloadingId === cert.id}
                        onClick={() => handleDownloadPdf(cert)}
                        className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-bg-base hover:bg-primary-dim disabled:opacity-50 cursor-pointer"
                      >
                        {downloadingId === cert.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Download PDF
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(cert.id);
                          setTimeout(handlePrint, 60);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-3 py-1.5 text-xs font-semibold text-text-main hover:border-primary/50 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                      </button>

                      <Link
                        href={`/verify/${encodeURIComponent(cert.credentialId)}`}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-base px-3 py-1.5 text-xs font-semibold text-text-dim hover:text-primary transition-colors ml-auto"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-success" />
                        Verify
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active Certificate Visual Preview (Also Printable) */}
          {selectedCert && (
            <section className="space-y-3">
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-text-main">
                  Certificate Preview — {selectedCert.credentialId}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingId === selectedCert.id}
                    onClick={() => handleDownloadPdf(selectedCert)}
                    className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3.5 py-1.5 text-xs font-semibold text-bg-base hover:bg-primary-dim disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border-sharp bg-bg-surface px-3.5 py-1.5 text-xs font-semibold text-text-main hover:border-primary/50 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>
              </div>

              <CertificateCard certificate={selectedCert} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
