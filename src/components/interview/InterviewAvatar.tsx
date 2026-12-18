"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import type { InterviewVoiceState } from "@/lib/ai/useInterviewVoice";
import { Loader2, Mic, Sparkles, Volume2 } from "lucide-react";

export type AvatarState = InterviewVoiceState | "completed";

export interface InterviewAvatarProps {
  state: AvatarState;
  speakingText?: string;
  interviewerName?: string;
  companyLabel?: string;
}

export default function InterviewAvatar({
  state,
  interviewerName = "IRIS",
  companyLabel,
}: InterviewAvatarProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Subtle randomized periodic idle blinking (3.2s - 5.8s)
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout>;
    let openTimeout: ReturnType<typeof setTimeout>;
    let active = true;

    const scheduleBlink = () => {
      const delay = 3200 + Math.random() * 2600;
      blinkTimeout = setTimeout(() => {
        if (!active) return;
        setIsBlinking(true);
        openTimeout = setTimeout(() => {
          if (!active) return;
          setIsBlinking(false);
          scheduleBlink();
        }, 135);
      }, delay);
    };

    scheduleBlink();
    return () => {
      active = false;
      clearTimeout(blinkTimeout);
      clearTimeout(openTimeout);
    };
  }, []);

  const statusConfig = {
    idle: {
      label: "Ready",
      dotClass: "bg-emerald-400",
      borderClass: "border-border-sharp",
      ringClass: "",
      portraitClass: "scale-100 brightness-100",
    },
    listening: {
      label: "Listening...",
      dotClass: "bg-red-400 animate-pulse",
      borderClass: "border-red-400/60",
      ringClass: "ring-1 ring-red-400/40",
      portraitClass: "scale-[1.018] brightness-[1.03]",
    },
    processing: {
      label: "Thinking...",
      dotClass: "bg-amber-400 animate-pulse",
      borderClass: "border-amber-400/60",
      ringClass: "ring-1 ring-amber-400/35",
      portraitClass: "scale-[1.008] brightness-95",
    },
    speaking: {
      label: "Speaking...",
      dotClass: "bg-primary animate-pulse",
      borderClass: "border-primary/80",
      ringClass: "ring-2 ring-primary/45 shadow-[0_0_28px_rgba(255,107,0,0.18)]",
      portraitClass: "scale-[1.014] brightness-[1.04]",
    },
    error: {
      label: "Voice Fallback",
      dotClass: "bg-red-500",
      borderClass: "border-red-500/45",
      ringClass: "",
      portraitClass: "scale-100 brightness-95",
    },
    completed: {
      label: "Session Complete",
      dotClass: "bg-emerald-400",
      borderClass: "border-emerald-500/45",
      ringClass: "",
      portraitClass: "scale-100 brightness-95",
    },
  }[state];

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-sm border bg-[#0e1015] transition-all duration-300 ${statusConfig.borderClass} ${statusConfig.ringClass}`}
      aria-label={`AI Interviewer ${interviewerName}, status: ${statusConfig.label}`}
    >
      {/* Realistic IRIS Video-Call Portrait */}
      {!imageError ? (
        <div
          className={`relative h-full w-full transition-transform duration-700 ease-out motion-reduce:transition-none ${statusConfig.portraitClass}`}
        >
          <Image
            src="/images/iris.png"
            alt={`${interviewerName} — AI Interviewer`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 42vw"
            onError={() => setImageError(true)}
            className="object-cover object-[50%_20%] select-none"
          />

          {/* Subtle idle blinking overlay aligned to IRIS eye region */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-75 motion-reduce:hidden ${
              isBlinking ? "opacity-100" : "opacity-0"
            }`}
          >
            <div
              className="absolute h-[2.4%] w-[4.2%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[1.5px]"
              style={{
                left: "49.4%",
                top: "24.2%",
                background:
                  "radial-gradient(ellipse at center, rgba(196,144,120,0.92) 45%, rgba(168,118,96,0.55) 85%, transparent 100%)",
              }}
            />
            <div
              className="absolute h-[2.4%] w-[4.2%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[1.5px]"
              style={{
                left: "56.9%",
                top: "25.4%",
                background:
                  "radial-gradient(ellipse at center, rgba(196,144,120,0.92) 45%, rgba(168,118,96,0.55) 85%, transparent 100%)",
              }}
            />
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-bg-elevated text-center p-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-primary/40 bg-primary/15 font-sans text-xl font-bold text-primary">
            IR
          </div>
          <p className="mt-3 font-sans text-sm font-semibold text-text-main">
            {interviewerName} · AI Interviewer
          </p>
          <p className="mt-1 text-xs text-text-sub">
            Portrait unavailable (`public/images/iris.png`)
          </p>
        </div>
      )}

      {/* Subtle studio video-call vignette for readable HUD overlays */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35"
      />

      {/* Top HUD status & video-call badge */}
      <div className="absolute left-3 right-3 top-3 z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 bg-black/65 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-text-main backdrop-blur-md">
          <span className={`h-1.5 w-1.5 rounded-full ${statusConfig.dotClass}`} />
          {statusConfig.label}
        </span>

        <div className="flex items-center gap-1.5">
          {companyLabel && (
            <span className="rounded-sm border border-white/15 bg-black/65 px-2 py-0.5 font-mono text-[10px] text-text-dim backdrop-blur-md">
              {companyLabel} Panel
            </span>
          )}
          <span className="rounded-sm border border-white/15 bg-black/65 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-text-sub backdrop-blur-md">
            Live Call
          </span>
        </div>
      </div>

      {/* Bottom video-call nameplate + voice activity bars */}
      <div className="absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2 rounded-sm border border-white/15 bg-black/70 px-3 py-1.5 backdrop-blur-md">
        <div className="min-w-0 flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
          <p className="truncate font-sans text-xs font-bold text-text-main">
            {interviewerName} · AI Interviewer
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-text-sub">
          {state === "speaking" ? (
            <>
              <Volume2 className="h-3.5 w-3.5 text-primary" />
              <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
                {[0.45, 0.95, 0.65, 1, 0.5].map((h, idx) => (
                  <span
                    key={idx}
                    className="w-0.5 rounded-full bg-primary motion-safe:animate-pulse"
                    style={{
                      height: `${Math.round(h * 12)}px`,
                      animationDelay: `${idx * 95}ms`,
                    }}
                  />
                ))}
              </span>
            </>
          ) : state === "listening" ? (
            <Mic className="h-3.5 w-3.5 text-red-400 animate-pulse" />
          ) : state === "processing" ? (
            <Loader2 className="h-3.5 w-3.5 text-amber-400 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-primary/85" />
          )}
        </div>
      </div>
    </div>
  );
}
