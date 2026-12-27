"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

export interface AdminCertificateRow {
  id: string;
  credentialId: string;
  studentName: string;
  courseName: string;
  assessmentResult: string;
  issueDate: string;
  status: string;
  revocationReason: string | null;
}

export default function SuperAdminCertificateManager({
  initialCertificates,
}: {
  initialCertificates: AdminCertificateRow[];
}) {
  const [certificates, setCertificates] =
    useState<AdminCertificateRow[]>(initialCertificates);
  const [searchId, setSearchId] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = searchId.trim()
    ? certificates.filter(
        (c) =>
          c.credentialId.toLowerCase().includes(searchId.trim().toLowerCase()) ||
          c.studentName.toLowerCase().includes(searchId.trim().toLowerCase()) ||
          c.courseName.toLowerCase().includes(searchId.trim().toLowerCase())
      )
    : certificates;

  const handleToggleStatus = async (cert: AdminCertificateRow) => {
    const nextStatus =
      cert.status.toUpperCase() === "REVOKED" ? "VALID" : "REVOKED";
    setError(null);
    setUpdatingId(cert.credentialId);

    try {
      const res = await fetch(
        `/api/certificates/${encodeURIComponent(cert.credentialId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            revocationReason:
              nextStatus === "REVOKED"
                ? "Revoked by Super Admin"
                : undefined,
          }),
        }
      );

      const data = (await res.json()) as {
        success?: boolean;
        status?: string;
        revocationReason?: string | null;
        error?: string;
      };

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to update certificate status.");
        return;
      }

      setCertificates((prev) =>
        prev.map((item) =>
          item.credentialId === cert.credentialId
            ? {
                ...item,
                status: data.status ?? nextStatus,
                revocationReason: data.revocationReason ?? null,
              }
            : item
        )
      );
    } catch {
      setError("Network error while updating certificate status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const trimmedQuery = searchId.trim();

  return (
    <div className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Award className="h-5 w-5 text-primary shrink-0" />
          <div>
            <h2 className="font-display text-base font-bold text-text-main">
              Certificate Management &amp; Verification
            </h2>
            <p className="font-sans text-xs text-text-dim">
              Inspect issued credentials, open public verification pages, or
              revoke/restore certificate validity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 text-text-sub absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Filter or paste SF-YYYY-..."
              className="w-full rounded-sm border border-border-sharp bg-bg-base pl-8 pr-3 py-1.5 font-mono text-xs text-text-main placeholder:text-text-sub focus:border-primary focus:outline-none"
            />
          </div>
          {trimmedQuery && (
            <Link
              href={`/verify/${encodeURIComponent(trimmedQuery)}`}
              className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-3 py-1.5 font-mono text-xs font-semibold text-primary hover:bg-primary/20 shrink-0"
            >
              Verify ID
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-border-sharp bg-bg-base/70 p-6 text-center text-xs text-text-dim">
          No certificates match your filter yet. Issued certificates appear here
          automatically once students qualify.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border-sharp font-mono text-[10px] uppercase tracking-wider text-text-sub">
                <th className="py-2.5 pr-4">Credential ID</th>
                <th className="py-2.5 pr-4">Recipient</th>
                <th className="py-2.5 pr-4">Program / Track</th>
                <th className="py-2.5 pr-4">Assessment</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-sharp/60">
              {filtered.map((cert) => {
                const isRevoked = cert.status.toUpperCase() === "REVOKED";
                const isBusy = updatingId === cert.credentialId;
                return (
                  <tr key={cert.id} className="hover:bg-bg-base/40">
                    <td className="py-3 pr-4 font-mono font-semibold text-primary whitespace-nowrap">
                      {cert.credentialId}
                    </td>
                    <td className="py-3 pr-4 font-sans text-text-main whitespace-nowrap">
                      {cert.studentName}
                    </td>
                    <td className="py-3 pr-4 font-sans text-text-dim whitespace-nowrap">
                      {cert.courseName}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-text-dim whitespace-nowrap">
                      {cert.assessmentResult}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          isRevoked
                            ? "border border-red-500/30 bg-red-500/15 text-red-300"
                            : "border border-success/30 bg-success/15 text-success"
                        }`}
                      >
                        {isRevoked ? (
                          <ShieldAlert className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {cert.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/verify/${encodeURIComponent(cert.credentialId)}`}
                        className="inline-flex items-center gap-1 rounded-sm border border-border-sharp bg-bg-base px-2.5 py-1 font-mono text-[11px] text-text-main hover:border-primary/50 hover:text-primary"
                      >
                        <ShieldCheck className="h-3 w-3 text-success" />
                        Verify
                      </Link>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(cert)}
                        className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                          isRevoked
                            ? "border-success/40 bg-success/10 text-success hover:bg-success/20"
                            : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                        }`}
                      >
                        {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                        {isRevoked ? "Restore" : "Revoke"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
