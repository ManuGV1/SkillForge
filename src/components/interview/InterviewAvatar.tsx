"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type {
  InterviewVoiceState,
  SpeechBoundaryState,
} from "@/lib/ai/useInterviewVoice";
import { Loader2, Mic, Sparkles, Volume2 } from "lucide-react";

export type AvatarState = InterviewVoiceState | "completed";

export interface InterviewAvatarProps {
  state: AvatarState;
  speakingText?: string;
  speechBoundary?: SpeechBoundaryState | null;
  interviewerName?: string;
  companyLabel?: string;
}

interface MouthPose {
  openness: number; // 0 (closed) .. 1 (wide open)
  widthScale: number; // 0.72 (rounded "o/u") .. 1.12 (wide "e/i")
}

function scoreWordMouthPose(word: string): MouthPose {
  const lower = word.toLowerCase();
  if (!lower) return { openness: 0.28, widthScale: 1.0 };
  if (/[ao]/.test(lower)) return { openness: 0.92, widthScale: 0.94 };
  if (/[ei]/.test(lower)) return { openness: 0.68, widthScale: 1.12 };
  if (/[u]/.test(lower)) return { openness: 0.74, widthScale: 0.76 };
  if (/^[bmp]/.test(lower)) return { openness: 0.14, widthScale: 0.9 };
  return { openness: 0.52, widthScale: 1.0 };
}

export default function InterviewAvatar({
  state,
  speechBoundary = null,
  interviewerName = "IRIS",
  companyLabel,
}: InterviewAvatarProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [mouthPose, setMouthPose] = useState<MouthPose>({
    openness: 0,
    widthScale: 1,
  });
  const [speakingTilt, setSpeakingTilt] = useState<{ y: number; rot: number }>({
    y: 0,
    rot: 0,
  });

  const lastBoundaryAtRef = useRef<number>(0);
  const targetOpennessRef = useRef<number>(0);
  const targetWidthRef = useRef<number>(1);

  // 1. Clearly visible, natural, varied-interval eye blinking (with occasional double-blinks)
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout>;
    let openTimeout: ReturnType<typeof setTimeout>;
    let doubleBlinkTimeout: ReturnType<typeof setTimeout>;
    let active = true;

    const triggerBlink = (onDone: () => void) => {
      if (!active) return;
      setIsBlinking(true);
      const holdMs = 125 + Math.floor(Math.random() * 45);
      openTimeout = setTimeout(() => {
        if (!active) return;
        setIsBlinking(false);
        onDone();
      }, holdMs);
    };

    const scheduleNext = () => {
      // Slightly longer natural intervals while actively speaking
      const baseMin = state === "speaking" ? 2600 : 2100;
      const spread = state === "speaking" ? 3200 : 3300;
      const delay = baseMin + Math.random() * spread;

      blinkTimeout = setTimeout(() => {
        if (!active) return;
        triggerBlink(() => {
          // ~20% natural double-blink probability
          if (Math.random() < 0.2) {
            doubleBlinkTimeout = setTimeout(() => {
              triggerBlink(scheduleNext);
            }, 190);
          } else {
            scheduleNext();
          }
        });
      }, delay);
    };

    scheduleNext();
    return () => {
      active = false;
      clearTimeout(blinkTimeout);
      clearTimeout(openTimeout);
      clearTimeout(doubleBlinkTimeout);
    };
  }, [state]);

  // 2. Capture real-time TTS word boundary events when SpeechSynthesisUtterance emits them
  useEffect(() => {
    if (state !== "speaking" || !speechBoundary) return;
    const word = speechBoundary.spokenText.slice(
      speechBoundary.charIndex,
      speechBoundary.charIndex + Math.max(1, speechBoundary.charLength)
    );
    const pose = scoreWordMouthPose(word);
    lastBoundaryAtRef.current = performance.now();
    targetOpennessRef.current = pose.openness;
    targetWidthRef.current = pose.widthScale;
  }, [state, speechBoundary]);

  // 3. Smooth 60fps mouth & subtle speaking-expression animation synchronized to voice playback
  useEffect(() => {
    if (state !== "speaking") {
      targetOpennessRef.current = 0;
      targetWidthRef.current = 1;
      const rafReset = requestAnimationFrame(() => {
        setMouthPose({ openness: 0, widthScale: 1 });
        setSpeakingTilt({ y: 0, rot: 0 });
      });
      return () => cancelAnimationFrame(rafReset);
    }

    let rafId = 0;
    let currentOpen = 0.2;
    let currentWidth = 1;
    const startTime = performance.now();

    const tick = (now: number) => {
      const msSinceBoundary = now - lastBoundaryAtRef.current;

      // If real TTS boundary events arrived recently (<320ms), follow & decay smoothly;
      // otherwise run a natural speech-cadence envelope synced to active TTS playback.
      let desiredOpen: number;
      let desiredWidth: number;
      if (lastBoundaryAtRef.current > 0 && msSinceBoundary < 340) {
        const decay = Math.max(0.18, 1 - msSinceBoundary / 360);
        desiredOpen = targetOpennessRef.current * decay;
        desiredWidth = targetWidthRef.current;
      } else {
        const t = (now - startTime) / 1000;
        const syllable =
          0.5 +
          0.35 * Math.sin(t * 14.5) +
          0.15 * Math.cos(t * 23.0);
        desiredOpen = Math.max(0.12, Math.min(0.88, syllable));
        desiredWidth = 0.88 + 0.2 * Math.sin(t * 7.2);
      }

      currentOpen += (desiredOpen - currentOpen) * 0.36;
      currentWidth += (desiredWidth - currentWidth) * 0.3;

      const elapsedSec = (now - startTime) / 1000;
      const nodY = Math.sin(elapsedSec * 2.4) * 1.4;
      const nodRot = Math.sin(elapsedSec * 1.35) * 0.45;

      setMouthPose({
        openness: Number(currentOpen.toFixed(3)),
        widthScale: Number(currentWidth.toFixed(3)),
      });
      setSpeakingTilt({
        y: Number(nodY.toFixed(2)),
        rot: Number(nodRot.toFixed(2)),
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state]);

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
      portraitClass: "scale-[1.016] brightness-[1.05]",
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

  const mouthHeightPct = 0.7 + mouthPose.openness * 2.0;

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-sm border bg-[#0e1015] transition-all duration-300 ${statusConfig.borderClass} ${statusConfig.ringClass}`}
      aria-label={`AI Interviewer ${interviewerName}, status: ${statusConfig.label}`}
    >
      {/* Realistic IRIS Video-Call Portrait */}
      {!imageError ? (
        <div
          className={`relative h-full w-full transition-transform duration-500 ease-out motion-reduce:transition-none ${statusConfig.portraitClass}`}
          style={{
            transform:
              state === "speaking"
                ? `translateY(${speakingTilt.y}px) rotate(${speakingTilt.rot}deg)`
                : undefined,
          }}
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

          {/* Natural Eyelid Blink Overlay aligned to IRIS eyes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 motion-reduce:hidden"
          >
            {/* Viewer-left eye */}
            <div
              className="absolute origin-top overflow-hidden rounded-b-full transition-transform duration-75 ease-in-out"
              style={{
                left: "49.4%",
                top: "22.9%",
                width: "4.6%",
                height: "2.9%",
                transform: `translateX(-50%) rotate(-3deg) scaleY(${isBlinking ? 1 : 0})`,
                opacity: isBlinking ? 0.97 : 0,
                background:
                  "linear-gradient(180deg, rgba(198,144,120,0.98) 0%, rgba(164,113,92,0.96) 78%, rgba(45,28,24,0.92) 100%)",
                boxShadow: "0 1px 2px rgba(24,14,12,0.45)",
              }}
            />
            {/* Viewer-right eye */}
            <div
              className="absolute origin-top overflow-hidden rounded-b-full transition-transform duration-75 ease-in-out"
              style={{
                left: "56.9%",
                top: "24.1%",
                width: "4.6%",
                height: "2.9%",
                transform: `translateX(-50%) rotate(2deg) scaleY(${isBlinking ? 1 : 0})`,
                opacity: isBlinking ? 0.97 : 0,
                background:
                  "linear-gradient(180deg, rgba(198,144,120,0.98) 0%, rgba(164,113,92,0.96) 78%, rgba(45,28,24,0.92) 100%)",
                boxShadow: "0 1px 2px rgba(24,14,12,0.45)",
              }}
            />
          </div>

          {/* Speech-synchronized Mouth Articulation Overlay (active only while speaking) */}
          {state === "speaking" && mouthPose.openness > 0.05 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 motion-reduce:hidden"
              style={{
                left: "52.8%",
                top: "38.7%",
                width: `${(5.6 * mouthPose.widthScale).toFixed(2)}%`,
                height: `${mouthHeightPct.toFixed(2)}%`,
                transform: "translate(-50%, -50%) rotate(4deg)",
                borderRadius: "48% 48% 54% 54%",
                background:
                  "radial-gradient(ellipse at 50% 42%, rgba(62,22,26,0.88) 0%, rgba(105,40,42,0.72) 62%, rgba(185,102,94,0.35) 100%)",
                boxShadow:
                  "inset 0 2px 3px rgba(248,236,230,0.42), 0 0 4px rgba(190,115,100,0.3)",
              }}
            />
          )}

          {/* Subtle warm expression glow while speaking or listening */}
          {(state === "speaking" || state === "listening") && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                state === "speaking"
                  ? "bg-[radial-gradient(circle_at_53%_32%,rgba(255,140,64,0.12),transparent_48%)]"
                  : "bg-[radial-gradient(circle_at_53%_32%,rgba(248,113,113,0.08),transparent_48%)]"
              }`}
            />
          )}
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
                      height: `${Math.round(h * (6 + mouthPose.openness * 6))}px`,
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
