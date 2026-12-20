import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { CookieSettingsButton } from "@/components/cookies/CookieConsentProvider";

export const metadata: Metadata = {
  title: "Privacy Policy | SkillForge",
  description:
    "How SkillForge by Code404 handles account data, resumes, practice history, and optional analytics.",
};

export default function PrivacyPolicyPage() {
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

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-sm bg-primary/10 border border-primary/25 text-primary mt-0.5">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-text-main">
                Privacy Policy
              </h1>
              <p className="font-sans text-sm text-text-dim mt-1.5 max-w-2xl leading-relaxed">
                This notice explains what information SkillForge (by Code404)
                stores to provide learning, resume, interview, and placement
                preparation features, and how optional analytics work.
              </p>
            </div>
          </div>
        </div>

        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text-main">
            1. Account & Learning Data
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            When you create an account or sign in, SkillForge stores the details
            needed to run your workspace: your account profile (such as name,
            email address, and education or career goals), roadmap progress, DSA
            submissions, placement question attempts, and support requests you
            choose to submit.
          </p>
        </section>

        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text-main">
            2. Resumes & AI Interview Sessions
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            Resumes you save or upload and your AI Interview transcripts and
            evaluations are scoped to your user account so you can review your
            history and receive personalized feedback. Uploaded resumes and
            private interview transcripts are not added to the shared SkillForge
            placement knowledge base.
          </p>
        </section>

        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text-main">
            3. Cookies & Optional Usage Analytics
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            SkillForge uses essential cookies for sign-in sessions, security,
            guest placement attempt limits, and saving your cookie consent
            choice. First-party page usage analytics (
            <code className="font-mono text-xs text-text-main">
              /api/analytics/track
            </code>{" "}
            and the random browser ID{" "}
            <code className="font-mono text-xs text-text-main">sf_vid</code>)
            only run if you opt in through the cookie banner or Cookie Settings.
            Read the full list in our{" "}
            <Link
              href="/cookies"
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Cookie Policy
            </Link>
            .
          </p>
          <div className="pt-1">
            <CookieSettingsButton className="inline-flex items-center px-3.5 py-2 rounded-sm border border-primary/50 bg-primary/10 text-primary font-sans text-xs font-semibold hover:bg-primary/20 transition-colors cursor-pointer">
              Manage Cookie Settings
            </CookieSettingsButton>
          </div>
        </section>

        <section className="bg-bg-surface border border-border-sharp rounded-sm p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text-main">
            4. Contact & Support Requests
          </h2>
          <p className="font-sans text-sm text-text-dim leading-relaxed">
            If you have questions about your data or would like to request
            account assistance, contact the Code404 team via the{" "}
            <Link
              href="/support"
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Support page
            </Link>{" "}
            or email{" "}
            <a
              href="mailto:support.code404@gmail.com"
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              support.code404@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
