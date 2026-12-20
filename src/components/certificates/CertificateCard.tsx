"use client";

import React from "react";
import Link from "next/link";
import type { CertificateRecordDto } from "@/lib/certificates/certificateService";

function formatDisplayDate(iso: string): string {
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

export function CertificateCard({
  certificate,
}: {
  certificate: CertificateRecordDto;
}) {
  const isRevoked = certificate.status.toUpperCase() === "REVOKED";

  return (
    <div className="certificate-print-surface relative w-full overflow-hidden rounded-sm bg-white p-3 sm:p-5 text-[#0F2744] shadow-2xl">
      {/* Outer Navy Border */}
      <div className="relative border-[3px] border-[#0F2744] bg-[#FDFCF8] p-2 sm:p-3">
        {/* Inner Gold Border */}
        <div className="relative border-2 border-[#C59B27] px-4 py-6 sm:px-10 sm:py-9">
          {/* Fine Navy Hairline */}
          <div className="pointer-events-none absolute inset-1.5 border border-[#163A63]/30" />

          {/* Corner Gold Flourishes */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 h-5 w-5 border-t-[3px] border-l-[3px] border-[#C59B27]" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 h-5 w-5 border-t-[3px] border-r-[3px] border-[#C59B27]" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-5 w-5 border-b-[3px] border-l-[3px] border-[#C59B27]" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-5 w-5 border-b-[3px] border-r-[3px] border-[#C59B27]" />

          {isRevoked && (
            <div className="mb-4 rounded-sm border border-red-600/40 bg-red-50 px-3 py-1.5 text-center font-mono text-xs font-bold uppercase tracking-widest text-red-700">
              REVOKED CREDENTIAL
            </div>
          )}

          {/* Top Branding: SkillForge Logo & CODE404 */}
          <div className="relative z-10 flex flex-col items-center justify-center gap-2 text-center">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/skillforge-mark.png"
                alt="SkillForge"
                className="h-9 w-9 sm:h-11 sm:w-11 object-contain"
              />
              <div className="flex flex-col items-start leading-none">
                <span className="font-display text-lg sm:text-xl font-extrabold tracking-wider text-[#0F2744]">
                  SKILLFORGE
                </span>
                <span className="mt-1 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#9A7820] uppercase">
                  BY CODE404
                </span>
              </div>
            </div>

            <div className="mt-2 h-px w-40 bg-gradient-to-r from-transparent via-[#C59B27] to-transparent" />

            <h2 className="mt-2 font-serif text-2xl sm:text-4xl font-bold tracking-wide text-[#0F2744] uppercase">
              Certificate of Completion
            </h2>

            <p className="mt-1 font-sans text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#5F6C80]">
              This Credential Is Proudly Awarded To
            </p>
          </div>

          {/* Student Name & Course */}
          <div className="relative z-10 mt-5 text-center">
            <p className="font-serif text-3xl sm:text-5xl font-bold italic text-[#0F2744] tracking-tight">
              {certificate.studentName}
            </p>
            <div className="mx-auto mt-2.5 h-[2px] w-56 sm:w-80 bg-gradient-to-r from-transparent via-[#C59B27] to-transparent" />

            <p className="mx-auto mt-4 max-w-xl font-sans text-xs sm:text-sm text-[#414E62] leading-relaxed">
              {certificate.achievementText}
            </p>

            <p className="mt-3 font-serif text-xl sm:text-2xl font-bold text-[#163A63]">
              {certificate.courseName}
            </p>
          </div>

          {/* Completion Metrics Grid */}
          <div className="relative z-10 mt-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#D6DEEA] rounded-sm border border-[#D6DEEA] bg-[#F6F8FC]">
            <div className="px-3 py-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A7820]">
                Completion Date
              </div>
              <div className="mt-1 font-sans text-xs sm:text-sm font-bold text-[#0F2744]">
                {formatDisplayDate(certificate.completionDate)}
              </div>
            </div>
            <div className="px-3 py-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A7820]">
                Progress
              </div>
              <div className="mt-1 font-sans text-xs sm:text-sm font-bold text-[#0F2744]">
                {certificate.progressPercent}% Completed
              </div>
            </div>
            <div className="px-3 py-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A7820]">
                Assessment Result
              </div>
              <div className="mt-1 font-sans text-xs sm:text-sm font-bold text-[#0F2744]">
                {certificate.assessmentResult}
              </div>
            </div>
            <div className="px-3 py-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A7820]">
                Duration
              </div>
              <div className="mt-1 font-sans text-xs sm:text-sm font-bold text-[#0F2744]">
                {certificate.durationLabel}
              </div>
            </div>
          </div>

          {/* Bottom Authority Row: Signature Flourish | Gold Seal | QR Verification */}
          <div className="relative z-10 mt-8 grid grid-cols-1 md:grid-cols-3 items-end gap-6 pt-2">
            {/* Issuing Authority & Generic Signature Flourish */}
            <div className="flex flex-col items-center text-center">
              <svg
                viewBox="0 0 200 60"
                className="h-12 w-40 text-[#0F2744]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M18 44 C34 14, 52 10, 58 32 C62 46, 48 48, 66 28 C82 10, 96 14, 102 30 C108 42, 124 22, 144 26 C160 29, 172 18, 184 16"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M28 49 C68 41, 120 40, 176 44"
                  stroke="#C59B27"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>
              <div className="mt-1 w-44 border-t border-[#C59B27] pt-1.5">
                <div className="font-serif text-sm font-bold text-[#0F2744]">
                  {certificate.issuingAuthority}
                </div>
                <div className="font-mono text-[9px] uppercase tracking-widest text-[#5F6C80]">
                  Issuing Authority
                </div>
              </div>
            </div>

            {/* Premium Gold Certificate Seal */}
            <div className="flex flex-col items-center justify-center">
              <svg
                viewBox="0 0 120 130"
                className="h-24 w-24 drop-shadow-sm"
                aria-label="Official SkillForge Gold Seal"
              >
                <polygon points="38,76 54,76 34,124 22,114" fill="#0F2744" />
                <polygon points="82,76 66,76 86,124 98,114" fill="#0F2744" />
                <circle cx="60" cy="52" r="40" fill="#C59B27" />
                <circle
                  cx="60"
                  cy="52"
                  r="35"
                  fill="none"
                  stroke="#FFF3CC"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
                <circle cx="60" cy="52" r="29" fill="#0F2744" />
                <circle
                  cx="60"
                  cy="52"
                  r="25"
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="1"
                />
                <text
                  x="60"
                  y="48"
                  textAnchor="middle"
                  fill="#F5D266"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="sans-serif"
                  letterSpacing="1.5"
                >
                  VERIFIED
                </text>
                <text
                  x="60"
                  y="60"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="8"
                  fontWeight="600"
                  fontFamily="monospace"
                  letterSpacing="1.2"
                >
                  CODE404
                </text>
              </svg>
            </div>

            {/* Real QR Code & Unique Credential ID */}
            <div className="flex flex-col items-center text-center">
              <Link
                href={`/verify/${encodeURIComponent(certificate.credentialId)}`}
                className="rounded-sm border border-[#C59B27] bg-white p-1.5 shadow-sm transition-transform hover:scale-105"
                title="Open Public Verification Page"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={certificate.qrDataUrl}
                  alt={`QR verification code for ${certificate.credentialId}`}
                  className="h-20 w-20 object-contain"
                />
              </Link>
              <div className="mt-2 font-mono text-xs font-bold tracking-wider text-[#0F2744]">
                {certificate.credentialId}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-widest text-[#5F6C80]">
                Scan or Click to Verify
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
