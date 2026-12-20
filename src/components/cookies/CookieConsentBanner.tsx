"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { BarChart3, Cookie, ShieldCheck, X } from "lucide-react";

interface CookieConsentBannerProps {
  onAcceptAll: () => void;
  onRejectOptional: () => void;
  onManageCookies: () => void;
}

export function CookieConsentBanner({
  onAcceptAll,
  onRejectOptional,
  onManageCookies,
}: CookieConsentBannerProps) {
  const headingId = useId();
  const descriptionId = useId();

  return (
    <aside
      role="region"
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      className="no-print print:hidden fixed bottom-24 left-3 right-3 sm:bottom-5 sm:left-6 sm:right-24 z-40 sm:max-w-xl animate-fade-in-up"
    >
      <div className="bg-bg-surface/95 backdrop-blur-md border border-border-sharp rounded-sm shadow-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary/10 border border-primary/25 text-primary mt-0.5">
            <Cookie className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h2
              id={headingId}
              className="font-display text-base font-bold tracking-tight text-text-main"
            >
              We use cookies
            </h2>
            <p
              id={descriptionId}
              className="font-sans text-xs sm:text-[13px] text-text-dim leading-relaxed"
            >
              Essential cookies keep sign-in, security, and core practice
              features working. With your permission, we also use first-party
              analytics to understand page usage and improve SkillForge. We do
              not use advertising cookies. See our{" "}
              <Link
                href="/cookies"
                className="text-primary underline underline-offset-2 hover:text-primary-dim transition-colors"
              >
                Cookie Policy
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="text-primary underline underline-offset-2 hover:text-primary-dim transition-colors"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onAcceptAll}
            className="w-full sm:w-auto px-4 py-2 rounded-sm bg-primary text-bg-base font-sans text-xs font-semibold tracking-wide hover:bg-primary-dim transition-colors cursor-pointer"
          >
            Accept All
          </button>
          <button
            type="button"
            onClick={onRejectOptional}
            className="w-full sm:w-auto px-4 py-2 rounded-sm bg-bg-elevated border border-border-sharp text-text-main font-sans text-xs font-semibold tracking-wide hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
          >
            Reject Optional
          </button>
          <button
            type="button"
            onClick={onManageCookies}
            className="w-full sm:w-auto px-4 py-2 rounded-sm border border-transparent text-text-dim font-sans text-xs font-semibold tracking-wide hover:text-text-main hover:bg-bg-elevated transition-colors cursor-pointer sm:ml-auto"
          >
            Manage Cookies
          </button>
        </div>
      </div>
    </aside>
  );
}

interface CookiePreferencesModalProps {
  initialAnalytics: boolean;
  hasSavedConsent: boolean;
  onClose: () => void;
  onAcceptAll: () => void;
  onRejectOptional: () => void;
  onSavePreferences: (prefs: { analytics: boolean }) => void;
}

export function CookiePreferencesModal({
  initialAnalytics,
  hasSavedConsent,
  onClose,
  onAcceptAll,
  onRejectOptional,
  onSavePreferences,
}: CookiePreferencesModalProps) {
  const [analyticsEnabled, setAnalyticsEnabled] = useState(initialAnalytics);
  const titleId = useId();
  const descriptionId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="no-print print:hidden fixed inset-0 z-[60] flex items-center justify-center p-4 bg-bg-base/80 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface border border-border-sharp rounded-sm shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border-sharp bg-bg-base/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary/10 border border-primary/25 text-primary">
              <Cookie className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="font-display text-base font-bold tracking-tight text-text-main"
              >
                Cookie Settings
              </h2>
              <p
                id={descriptionId}
                className="font-sans text-xs text-text-dim mt-0.5"
              >
                Choose which optional cookies and storage SkillForge may use.
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close cookie settings"
            className="p-1.5 rounded-sm text-text-sub hover:text-text-main hover:bg-bg-elevated transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Categories */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Essential Cookies */}
          <div className="rounded-sm border border-border-sharp bg-bg-base/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  className="h-4 w-4 text-success shrink-0"
                  aria-hidden="true"
                />
                <h3 className="font-display text-sm font-semibold text-text-main">
                  Essential Cookies
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-wider text-success bg-success/10 border border-success/25 px-2 py-0.5 rounded-sm">
                  Always On
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked="true"
                  aria-label="Essential cookies (always enabled)"
                  disabled
                  className="relative inline-flex h-5 w-9 shrink-0 rounded-full bg-success/80 cursor-not-allowed opacity-80"
                >
                  <span className="inline-block h-3.5 w-3.5 rounded-full bg-bg-base translate-x-[18px] translate-y-[3px]" />
                </button>
              </div>
            </div>
            <p className="font-sans text-xs text-text-dim leading-relaxed">
              Required for SkillForge to function securely. Includes Auth.js
              sign-in session and CSRF tokens, the guest placement practice
              limit counter (
              <code className="font-mono text-[11px] text-text-main">
                guest_placement_attempts
              </code>
              ), and storing your cookie consent choice (
              <code className="font-mono text-[11px] text-text-main">
                sf_cookie_consent
              </code>
              ).
            </p>
          </div>

          {/* Analytics (Optional) */}
          <div className="rounded-sm border border-border-sharp bg-bg-base/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3
                  className="h-4 w-4 text-primary shrink-0"
                  aria-hidden="true"
                />
                <h3 className="font-display text-sm font-semibold text-text-main">
                  Analytics
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-wider text-text-sub">
                  {analyticsEnabled ? "Enabled" : "Optional"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={analyticsEnabled}
                  aria-label="Enable first-party usage analytics"
                  onClick={() => setAnalyticsEnabled((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                    analyticsEnabled ? "bg-primary" : "bg-border-sharp"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-bg-base transition-transform translate-y-[3px] ${
                      analyticsEnabled ? "translate-x-[18px]" : "translate-x-[3px]"
                    }`}
                  />
                </button>
              </div>
            </div>
            <p className="font-sans text-xs text-text-dim leading-relaxed">
              Helps the Code404 team measure page visits and device categories
              using first-party analytics (
              <code className="font-mono text-[11px] text-text-main">
                /api/analytics/track
              </code>
              ) and a random browser identifier (
              <code className="font-mono text-[11px] text-text-main">
                sf_vid
              </code>{" "}
              in localStorage). Turning this off stops tracking immediately and
              deletes{" "}
              <code className="font-mono text-[11px] text-text-main">
                sf_vid
              </code>
              .
            </p>
          </div>

          <p className="font-sans text-[11px] text-text-sub leading-relaxed">
            SkillForge does not use advertising, marketing, or third-party
            cross-site tracking cookies. Read more in our{" "}
            <Link
              href="/cookies"
              onClick={onClose}
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Cookie Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              onClick={onClose}
              className="text-primary underline underline-offset-2 hover:text-primary-dim"
            >
              Privacy Policy
            </Link>
            .
            {hasSavedConsent
              ? " Your updated preference takes effect immediately."
              : " Optional analytics stay off until you enable them."}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 border-t border-border-sharp bg-bg-base/60">
          <button
            type="button"
            onClick={onRejectOptional}
            className="w-full sm:w-auto px-4 py-2 rounded-sm border border-border-sharp bg-bg-elevated text-text-main font-sans text-xs font-semibold hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
          >
            Reject Optional
          </button>

          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button
              type="button"
              onClick={() =>
                onSavePreferences({ analytics: analyticsEnabled })
              }
              className="w-full sm:w-auto px-4 py-2 rounded-sm border border-primary/50 bg-primary/10 text-primary font-sans text-xs font-semibold hover:bg-primary/20 transition-colors cursor-pointer"
            >
              Save Preferences
            </button>
            <button
              type="button"
              onClick={onAcceptAll}
              className="w-full sm:w-auto px-4 py-2 rounded-sm bg-primary text-bg-base font-sans text-xs font-semibold hover:bg-primary-dim transition-colors cursor-pointer"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
