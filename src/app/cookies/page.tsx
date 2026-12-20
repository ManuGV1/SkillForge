import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BarChart3, Cookie, ShieldCheck } from "lucide-react";
import { CookieSettingsButton } from "@/components/cookies/CookieConsentProvider";

export const metadata: Metadata = {
  title: "Cookie Policy | SkillForge",
  description:
    "Details on the cookies and browser storage used by SkillForge by Code404 and how to manage your preferences.",
};

const essentialItems = [
  {
    name: "Auth.js session & security cookies",
    storage: "Cookie (HTTP-only)",
    purpose:
      "Maintains signed-in user sessions, CSRF protection, and login callback routing.",
    duration: "Session / configured auth session window",
  },
  {
    name: "guest_placement_attempts",
    storage: "Cookie + sessionStorage",
    purpose:
      "Tracks the number of placement practice attempts used by signed-out visitors (limit: 3).",
    duration: "Up to 30 days (cookie) / current tab session",
  },
  {
    name: "sf_cookie_consent",
    storage: "Cookie (SameSite=Lax)",
    purpose:
      "Stores your cookie consent decision (essential enabled, analytics enabled or disabled).",
    duration: "180 days",
  },
];

const workspaceItems = [
  {
    name: "dsa_code_<problemId>_<lang>",
    storage: "localStorage",
    purpose:
      "Saves your in-progress code editor drafts in the DSA Sandbox so work is not lost on refresh.",
  },
  {
    name: "skillforge_placement_solved / skillforge_placement_bookmarks",
    storage: "localStorage",
    purpose:
      "Stores solved placement question indicators and bookmarked questions in your browser.",
  },
  {
    name: "AI Tutor chat history",
    storage: "sessionStorage",
    purpose:
      "Keeps your current AI Tutor conversation thread available while browsing within the same tab.",
  },
];

export default function CookiePolicyPage() {
  return (
    <div className="w-full py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div className="space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-text-sub hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to SkillForge
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-sm bg-primary/10 border border-primary/25 text-primary mt-0.5">
                <Cookie className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-text-main">
                  Cookie Policy
                </h1>
                <p className="font-sans text-sm text-text-dim mt-1.5 max-w-2xl leading-relaxed">
                  This page describes the cookies and browser storage actually
                  used by SkillForge (by Code404) and how you can control
                  optional analytics.
                </p>
              </div>
            </div>

            <CookieSettingsButton className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-primary text-bg-base font-sans text-xs font-semibold hover:bg-primary-dim transition-colors cursor-pointer shrink-0">
              Open Cookie Settings
            </CookieSettingsButton>
          </div>
        </div>

        {/* Essential Cookies */}
        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-4 w-4 text-success shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-bold text-text-main">
                1. Essential Cookies
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-success bg-success/10 border border-success/25 px-2 py-0.5 rounded-sm">
              Always Enabled
            </span>
          </div>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            These cookies are required for core security, authentication, and
            site functionality and cannot be disabled through Cookie Settings.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-sharp text-text-sub font-mono uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Storage</th>
                  <th className="py-2.5 pr-4">Purpose</th>
                  <th className="py-2.5">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-sharp/60 font-sans text-text-dim">
                {essentialItems.map((item) => (
                  <tr key={item.name}>
                    <td className="py-3 pr-4 font-mono text-[11px] text-text-main whitespace-nowrap">
                      {item.name}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {item.storage}
                    </td>
                    <td className="py-3 pr-4 leading-relaxed">{item.purpose}</td>
                    <td className="py-3 whitespace-nowrap">{item.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Optional Analytics */}
        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <BarChart3
                className="h-4 w-4 text-primary shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-bold text-text-main">
                2. Optional Analytics
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-text-sub bg-bg-elevated border border-border-sharp px-2 py-0.5 rounded-sm">
              Off Until Consented
            </span>
          </div>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            First-party usage analytics only run after you select{" "}
            <strong className="text-text-main">Accept All</strong> or enable{" "}
            <strong className="text-text-main">Analytics</strong> in Cookie
            Settings. When enabled, SkillForge stores a random browser ID (
            <code className="font-mono text-xs text-text-main">sf_vid</code> in{" "}
            <code className="font-mono text-xs text-text-main">localStorage</code>
            ) and sends page visit metadata (page path, optional referrer,
            browser/OS/device category, and user ID if signed in) to{" "}
            <code className="font-mono text-xs text-text-main">
              /api/analytics/track
            </code>
            .
          </p>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            If you choose <strong className="text-text-main">Reject Optional</strong>{" "}
            or later turn Analytics off, tracking stops immediately, the{" "}
            <code className="font-mono text-xs text-text-main">sf_vid</code>{" "}
            identifier is removed from your browser, and the server skips any
            incoming analytics request without valid consent.
          </p>
        </section>

        {/* Functional Browser Storage */}
        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-text-main">
            3. Functional Browser Storage
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            When you use interactive tools inside SkillForge, your browser
            stores limited state locally so those features work smoothly. This
            data is not used for advertising or cross-site tracking.
          </p>
          <ul className="space-y-3">
            {workspaceItems.map((item) => (
              <li
                key={item.name}
                className="rounded-sm border border-border-sharp bg-bg-base/70 p-3.5 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-mono text-[11px] text-text-main">
                    {item.name}
                  </code>
                  <span className="font-mono text-[10px] text-text-sub uppercase">
                    {item.storage}
                  </span>
                </div>
                <p className="font-sans text-text-dim leading-relaxed">
                  {item.purpose}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* What We Do Not Use */}
        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text-main">
            4. Advertising & Third-Party Trackers
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            SkillForge does not currently embed advertising cookies, marketing
            pixels, or third-party cross-site analytics scripts. If optional
            categories change in the future, this policy and the Cookie Settings
            panel will be updated accordingly.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border-sharp text-xs font-sans text-text-dim">
          <p>
            Questions? Visit{" "}
            <Link
              href="/privacy"
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Privacy Policy
            </Link>{" "}
            or{" "}
            <Link
              href="/support"
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Contact Support
            </Link>
            .
          </p>
          <CookieSettingsButton className="font-sans text-xs font-semibold text-primary hover:underline cursor-pointer">
            Manage Cookie Preferences
          </CookieSettingsButton>
        </div>
      </div>
    </div>
  );
}
