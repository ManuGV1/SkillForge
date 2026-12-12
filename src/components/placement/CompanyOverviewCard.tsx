"use client";

import React, { useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Briefcase,
  Cpu,
  Globe2,
  Layers,
  ExternalLink,
  MessageSquareQuote,
  BookOpen,
  ShieldCheck,
  Sparkles,
  CalendarCheck,
} from "lucide-react";
import { CompanyProfileData } from "@/lib/placement/companyProfiles";

interface CompanyOverviewCardProps {
  profile: CompanyProfileData;
}

export default function CompanyOverviewCard({ profile }: CompanyOverviewCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"facts" | "prep">("facts");

  const getTypeBadgeStyle = (type: CompanyProfileData["companyType"]) => {
    switch (type) {
      case "Product-Based":
        return "bg-purple-950/50 text-purple-300 border-purple-800/50";
      case "Consulting":
        return "bg-blue-950/50 text-blue-300 border-blue-800/50";
      case "Hybrid":
        return "bg-cyan-950/50 text-cyan-300 border-cyan-800/50";
      default:
        return "bg-amber-950/50 text-amber-300 border-amber-800/50";
    }
  };

  return (
    <div className="rounded-sm bg-bg-surface border border-border-sharp overflow-hidden transition-all">
      {/* Compact Header Bar (Always Visible) */}
      <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-bg-surface via-bg-elevated/50 to-bg-surface">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm border uppercase tracking-wider ${getTypeBadgeStyle(
                profile.companyType
              )}`}
            >
              {profile.companyType}
            </span>
            <span className="font-mono text-[10px] text-text-dim flex items-center gap-1">
              <Globe2 className="h-3 w-3 text-text-sub" /> {profile.headquarters}
            </span>
            <span className="font-mono text-[10px] text-emerald-400 flex items-center gap-1">
              <CalendarCheck className="h-3 w-3" /> Verified {profile.lastVerified}
            </span>
          </div>

          <h3 className="font-display text-base sm:text-lg font-extrabold text-text-main tracking-tight flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary shrink-0" />
            <span>{profile.officialName} — Company &amp; Interview Guide</span>
          </h3>

          <p className="font-sans text-xs text-text-dim line-clamp-2 max-w-3xl leading-relaxed">
            {profile.overview}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary font-sans text-xs font-bold uppercase tracking-wider transition-colors"
        >
          {isExpanded ? (
            <>
              Hide Company Guide <ChevronUp className="h-4 w-4" />
            </>
          ) : (
            <>
              Explore Company &amp; Prep Guide <ChevronDown className="h-4 w-4" />
            </>
          )}
        </button>
      </div>

      {/* Expandable Details */}
      {isExpanded && (
        <div className="border-t border-border-sharp bg-bg-base/50 p-4 sm:p-6 space-y-5 animate-in fade-in duration-150">
          {/* Sub-tabs clearly distinguishing Verified Company Facts vs Interview Prep Advice */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-sharp/60 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSubTab("facts")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  activeSubTab === "facts"
                    ? "border-emerald-600/60 bg-emerald-950/40 text-emerald-300"
                    : "border-border-sharp bg-bg-surface text-text-sub hover:text-text-main"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Company Facts &amp; Hiring Process
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab("prep")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  activeSubTab === "prep"
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border-sharp bg-bg-surface text-text-sub hover:text-text-main"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Technical &amp; HR Interview Prep (Advice)
              </button>
            </div>

            <span className="font-mono text-[10px] text-text-sub">
              {activeSubTab === "facts"
                ? "Sourced from official portals & verified drive patterns"
                : "General interview preparation advice & sample responses"}
            </span>
          </div>

          {activeSubTab === "facts" ? (
            <div className="space-y-5">
              {/* 4 Info Cards: Products/Services, Tech Domains, Industries/Clients, Fresher Roles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" /> Products &amp; Services
                  </span>
                  <ul className="space-y-1 text-xs font-sans text-text-dim list-disc list-inside">
                    {profile.productsAndServices.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5" /> Technologies &amp; Technical Domains
                  </span>
                  <ul className="space-y-1 text-xs font-sans text-text-dim list-disc list-inside">
                    {profile.technologiesAndDomains.map((tech) => (
                      <li key={tech}>{tech}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5" /> Industries &amp; Clients
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {profile.industriesAndClients.industries.map((ind) => (
                      <span
                        key={ind}
                        className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-base border border-border-sharp text-text-main"
                      >
                        {ind}
                      </span>
                    ))}
                  </div>
                  <p className="font-sans text-[11px] text-text-sub leading-relaxed pt-1">
                    {profile.industriesAndClients.clientsNote}
                  </p>
                </div>

                <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" /> Fresher Job Roles
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {profile.fresherRoles.map((role) => (
                      <span
                        key={role}
                        className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-primary/10 border border-primary/30 text-primary font-semibold"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                  <p className="font-sans text-[11px] text-text-sub pt-1">
                    Note: Exact role titles and compensation bands vary by hiring cycle and campus/off-campus drive.
                  </p>
                </div>
              </div>

              {/* Recruitment Process & Rounds */}
              <div className="space-y-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-main block">
                  Typical Recruitment Process &amp; Interview Rounds
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {profile.recruitmentRounds.map((r) => (
                    <div
                      key={r.step}
                      className="p-3 rounded-sm bg-bg-surface border border-border-sharp/80 space-y-1"
                    >
                      <span className="font-mono text-[10px] text-primary font-bold uppercase">
                        {r.step}
                      </span>
                      <div className="font-sans text-xs font-bold text-text-main">{r.title}</div>
                      <p className="font-sans text-[11px] text-text-dim">{r.focus}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Sources */}
              <div className="pt-2 border-t border-border-sharp/50 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-[10px] text-text-sub uppercase">Sources:</span>
                  {profile.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[11px] text-primary hover:underline inline-flex items-center gap-1"
                    >
                      <ExternalLink className="h-3 w-3" /> {src.label}
                    </a>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-text-sub">
                  Last Verified: {profile.lastVerified}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Advice Notice */}
              <div className="p-3 rounded-sm bg-primary/5 border border-primary/25 text-xs font-sans text-text-dim">
                <strong className="text-primary font-mono text-[10px] uppercase tracking-wider mr-2">
                  Preparation Guidance:
                </strong>
                The technical topics and sample HR responses below are SkillForge interview preparation advice tailored to {profile.officialName}&apos;s hiring pattern, not official company answer keys.
              </div>

              {/* Technical Prep Topics */}
              <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" /> Key Technical Interview Preparation Topics
                </span>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-sans text-text-main">
                  {profile.technicalPrepTopics.map((topic) => (
                    <li
                      key={topic}
                      className="p-2.5 rounded-sm bg-bg-base border border-border-sharp/70 flex items-start gap-2"
                    >
                      <span className="text-primary font-mono font-bold">›</span>
                      <span>{topic}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Common HR Questions with Sample Answers */}
              <div className="space-y-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <MessageSquareQuote className="h-3.5 w-3.5" /> Common Company-Related HR Questions &amp; Sample Answers
                </span>
                <div className="space-y-3">
                  {profile.hrQuestions.map((hr) => (
                    <div
                      key={hr.question}
                      className="p-4 rounded-sm bg-bg-surface border border-border-sharp space-y-1.5"
                    >
                      <div className="font-sans text-xs font-bold text-text-main">
                        Q: {hr.question}
                      </div>
                      <p className="font-sans text-xs text-text-dim leading-relaxed">
                        <span className="font-mono text-[10px] text-emerald-400 font-bold uppercase mr-1.5">
                          Sample Approach:
                        </span>
                        {hr.sampleAnswer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
