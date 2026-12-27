import React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpenCheck,
  Cpu,
  Database,
  FileSearch,
  LifeBuoy,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { getAiProviderConfigSummary } from "@/lib/ai/aiProvider";
import SuperAdminCertificateManager, {
  type AdminCertificateRow,
} from "@/components/admin/SuperAdminCertificateManager";

export default async function SuperAdminDashboard({
  operatorEmail,
  operatorName,
}: {
  operatorEmail: string;
  operatorName?: string | null;
}) {
  const since30d = new Date();
  since30d.setDate(since30d.getDate() - 30);

  const [
    totalUsers,
    adminUsers,
    superAdminUsers,
    rolesList,
    totalVisits30d,
    totalVisitsAll,
    totalQuestions,
    approvedQuestions,
    pendingResearchItems,
    researchSources,
    totalTickets,
    openTickets,
    totalCertificates,
    validCertificates,
    recentCertificateRows,
    ragDocuments,
    ragChunks,
    careerPathsCount,
    dsaProblemsCount,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { role: { name: "ADMIN" } } }),
    db.user.count({ where: { role: { name: "SUPER_ADMIN" } } }),
    db.role.findMany({ select: { id: true, name: true, description: true } }),
    db.pageVisit.count({ where: { createdAt: { gte: since30d } } }),
    db.pageVisit.count(),
    db.placementQuestion.count(),
    db.placementQuestion.count({ where: { isApproved: true } }),
    db.placementResearchItem.count({ where: { status: "PENDING" } }),
    db.placementResearchSource.count(),
    db.supportRequest.count(),
    db.supportRequest.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.certificate.count(),
    db.certificate.count({ where: { status: "VALID" } }),
    db.certificate.findMany({
      orderBy: { issueDate: "desc" },
      take: 10,
      select: {
        id: true,
        credentialId: true,
        studentName: true,
        courseName: true,
        assessmentResult: true,
        issueDate: true,
        status: true,
        revocationReason: true,
      },
    }),
    db.ragDocument.count(),
    db.ragChunk.count(),
    db.careerPath.count(),
    db.dsaProblem.count(),
  ]);

  const aiProviders = getAiProviderConfigSummary();

  const certificateRows: AdminCertificateRow[] = recentCertificateRows.map((c) => ({
    id: c.id,
    credentialId: c.credentialId,
    studentName: c.studentName,
    courseName: c.courseName,
    assessmentResult: c.assessmentResult,
    issueDate: c.issueDate.toISOString(),
    status: c.status,
    revocationReason: c.revocationReason,
  }));

  const adminModules = [
    {
      title: "User Management & Role Control",
      description:
        "Inspect all platform accounts, view role assignments, and create ADMIN or SUPER_ADMIN accounts with bcrypt security.",
      href: "/admin/users",
      cta: "Manage Users & Roles",
      badge: `${adminUsers + superAdminUsers} Admins`,
      meta: `${totalUsers} Total Users • ${superAdminUsers} Super Admin(s)`,
      icon: Users,
      accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
    },
    {
      title: "Platform Analytics",
      description:
        "Review privacy-conscious traffic telemetry, unique visitors, member vs anonymous sessions, and device metrics.",
      href: "/admin/analytics",
      cta: "Open Analytics",
      badge: `${totalVisits30d} (30d)`,
      meta: `${totalVisitsAll} All-Time Page Visits`,
      icon: Activity,
      accent: "text-primary border-primary/30 bg-primary/10",
    },
    {
      title: "Content: Placement Question Bank",
      description:
        "Create, edit, approve, and delete placement questions and import company PDF papers with OCR review.",
      href: "/admin/placement",
      cta: "Manage Question Bank",
      badge: `${approvedQuestions}/${totalQuestions} Approved`,
      meta: `${careerPathsCount} Career Paths • ${dsaProblemsCount} DSA Problems`,
      icon: BookOpenCheck,
      accent: "text-purple-400 border-purple-500/30 bg-purple-500/10",
    },
    {
      title: "Content: Placement Research & Scraper",
      description:
        "Collect public placement reports, review duplicate/company flags, approve/reject items, and export CSV/JSON.",
      href: "/admin/placement/research",
      cta: "Open Research Queue",
      badge: `${pendingResearchItems} Pending`,
      meta: `${researchSources} Configured Sources`,
      icon: FileSearch,
      accent: "text-cyan-400 border-cyan-500/30 bg-cyan-500/10",
    },
    {
      title: "Support Operations",
      description:
        "Review user support tickets submitted to Code404 Support and update ticket statuses (OPEN, IN_PROGRESS, RESOLVED).",
      href: "/admin/support",
      cta: "Open Support Portal",
      badge: `${openTickets} Active`,
      meta: `${totalTickets} Total Support Tickets`,
      icon: LifeBuoy,
      accent: "text-blue-400 border-blue-500/30 bg-blue-500/10",
    },
    {
      title: "Unified Admin Portal",
      description:
        "Access the standard Code404 administrative hub and server-side authorization overview.",
      href: "/admin",
      cta: "Open /admin Hub",
      badge: "SUPER_ADMIN",
      meta: "Full Administrative Access",
      icon: ShieldCheck,
      accent: "text-amber-300 border-amber-500/30 bg-amber-500/10",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-border-sharp pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-sm bg-primary/10 border border-primary/30 text-primary shrink-0">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
                PLATFORM GOVERNANCE
              </span>
              <span className="rounded-sm border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                SUPER_ADMIN
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text-main">
              SkillForge Super Admin Control Center
            </h1>
            <p className="font-sans text-xs text-text-dim">
              Signed in as{" "}
              <strong className="text-text-main">
                {operatorName || operatorEmail}
              </strong>{" "}
              (<span className="font-mono">{operatorEmail}</span>)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/users"
            className="rounded-sm bg-primary px-4 py-2 font-sans text-xs font-semibold uppercase tracking-wider text-bg-base hover:bg-primary-dim transition-colors"
          >
            Users &amp; Roles
          </Link>
          <Link
            href="/admin/analytics"
            className="rounded-sm border border-border-sharp bg-bg-surface px-4 py-2 font-sans text-xs font-semibold uppercase tracking-wider text-text-main hover:border-primary/50 transition-colors"
          >
            Analytics
          </Link>
          <Link
            href="/admin/placement"
            className="rounded-sm border border-border-sharp bg-bg-surface px-4 py-2 font-sans text-xs font-semibold uppercase tracking-wider text-text-main hover:border-primary/50 transition-colors"
          >
            Content
          </Link>
        </div>
      </div>

      {/* Top Platform KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            Total Users
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {totalUsers}
          </div>
          <div className="font-mono text-[11px] text-emerald-400">
            {superAdminUsers} Super / {adminUsers} Admin
          </div>
        </div>

        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            30d Page Visits
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {totalVisits30d}
          </div>
          <div className="font-mono text-[11px] text-text-dim">
            {totalVisitsAll} all-time
          </div>
        </div>

        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            Question Bank
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {approvedQuestions}
          </div>
          <div className="font-mono text-[11px] text-text-dim">
            of {totalQuestions} total
          </div>
        </div>

        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            Research Queue
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {pendingResearchItems}
          </div>
          <div className="font-mono text-[11px] text-cyan-400">
            {researchSources} sources
          </div>
        </div>

        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            Certificates
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {totalCertificates}
          </div>
          <div className="font-mono text-[11px] text-success">
            {validCertificates} valid
          </div>
        </div>

        <div className="rounded-sm border border-border-sharp bg-bg-surface p-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
            Open Tickets
          </div>
          <div className="font-display text-2xl font-bold text-text-main">
            {openTickets}
          </div>
          <div className="font-mono text-[11px] text-text-dim">
            of {totalTickets} tickets
          </div>
        </div>
      </section>

      {/* Administration Modules Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-text-main">
            Administration Modules
          </h2>
          <span className="font-mono text-[11px] text-text-sub">
            Role-Protected Endpoints
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {adminModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.href}
                className="bg-bg-surface border border-border-sharp rounded-sm p-5 hover:border-primary/50 transition-colors flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className={`p-2 rounded-sm border ${mod.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-sm border border-border-sharp bg-bg-base px-2.5 py-0.5 font-mono text-[11px] text-text-main">
                      {mod.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-text-main">
                      {mod.title}
                    </h3>
                    <p className="mt-1 font-sans text-xs text-text-dim leading-relaxed">
                      {mod.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-border-sharp/60">
                  <div className="font-mono text-[11px] text-text-sub">
                    {mod.meta}
                  </div>
                  <Link
                    href={mod.href}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-sm bg-bg-base border border-border-sharp py-2 font-sans text-xs font-semibold uppercase tracking-wider text-text-main hover:border-primary hover:text-primary transition-colors"
                  >
                    {mod.cta}
                    <ArrowRight className="h-3.5 w-3.5 text-primary" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Certificate Management & Verification */}
      <SuperAdminCertificateManager initialCertificates={certificateRows} />

      {/* System Monitoring & Role Access Control */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* System Monitoring */}
        <div className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-display text-base font-bold text-text-main">
                System Monitoring &amp; AI Infrastructure
              </h2>
              <p className="font-sans text-xs text-text-dim">
                Live status of database, RAG knowledge index, and AI providers.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-text-dim">
                <Database className="h-3.5 w-3.5 text-success" />
                PostgreSQL / Prisma
              </span>
              <span className="font-mono font-semibold text-success">
                CONNECTED
              </span>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5">
              <span className="text-text-dim">RAG Knowledge Base</span>
              <span className="font-mono text-text-main">
                {ragDocuments} docs • {ragChunks} chunks
              </span>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5">
              <span className="text-text-dim">
                Primary AI ({aiProviders.cloudflare.llmModel})
              </span>
              <span
                className={`font-mono font-semibold ${
                  aiProviders.cloudflare.configured
                    ? "text-success"
                    : "text-amber-400"
                }`}
              >
                {aiProviders.cloudflare.configured ? "CONFIGURED" : "UNSET"}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2.5">
              <span className="text-text-dim">
                Fallback AI ({aiProviders.gemini.llmModels[0] || "Gemini"})
              </span>
              <span
                className={`font-mono font-semibold ${
                  aiProviders.gemini.configured
                    ? "text-success"
                    : "text-text-sub"
                }`}
              >
                {aiProviders.gemini.configured ? "CONFIGURED" : "NOT SET"}
              </span>
            </div>
          </div>
        </div>

        {/* Role & Access Control Overview */}
        <div className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Lock className="h-5 w-5 text-primary" />
              <div>
                <h2 className="font-display text-base font-bold text-text-main">
                  Role &amp; Access Control
                </h2>
                <p className="font-sans text-xs text-text-dim">
                  Active RBAC roles and server-side enforcement boundaries.
                </p>
              </div>
            </div>
            <Link
              href="/admin/users"
              className="font-mono text-xs text-primary hover:underline"
            >
              Manage &rarr;
            </Link>
          </div>

          <div className="space-y-2">
            {rolesList.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-sm border border-border-sharp bg-bg-base px-3.5 py-2 text-xs"
              >
                <span className="font-mono font-bold text-text-main">
                  {r.name}
                </span>
                <span className="text-text-dim truncate">
                  {r.description || "Platform role"}
                </span>
              </div>
            ))}
          </div>

          <ul className="text-[11px] text-text-dim space-y-1 list-disc list-inside pt-1">
            <li>
              Only <strong className="text-text-main">SUPER_ADMIN</strong> can
              create other <code className="font-mono text-primary">SUPER_ADMIN</code> accounts.
            </li>
            <li>
              All <code className="font-mono text-primary">/api/admin/*</code> and{" "}
              <code className="font-mono text-primary">PATCH /api/certificates/[credentialId]</code>{" "}
              routes enforce server-side RBAC.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
