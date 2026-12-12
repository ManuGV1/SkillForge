"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "./HeroAnimations";

// ─── Words & timing ───────────────────────────────────────────────────────────
const WORDS = ["AI", "DSA", "RESUME", "JOBS"] as const;

const HOLD_MS = 2000;
const TRANSITION_MS = 380;

export function WordCycler() {
  const reduced = useReducedMotion();
  const [wordIndex, setWordIndex] = useState(0);
  const [phase, setPhase] = useState<"visible" | "exiting" | "entering">("visible");
  const [boxWidth, setBoxWidth] = useState<number | null>(null);

  const measureRef = useRef<HTMLSpanElement>(null);

  const updateWidth = useCallback(() => {
    if (!measureRef.current) return;
    const width = Math.ceil(measureRef.current.getBoundingClientRect().width);
    if (width > 0) {
      setBoxWidth(width);
    }
  }, []);

  // Measure the active word + padding whenever wordIndex changes or window resizes
  useLayoutEffect(() => {
    updateWidth();
  }, [wordIndex, updateWidth]);

  useEffect(() => {
    window.addEventListener("resize", updateWidth);
    if (document?.fonts?.ready) {
      document.fonts.ready.then(updateWidth).catch(() => {});
    }
    return () => window.removeEventListener("resize", updateWidth);
  }, [updateWidth]);

  // Cycle words with smooth exit -> swap & resize -> enter
  useEffect(() => {
    if (reduced) {
      setWordIndex(0);
      setPhase("visible");
      return;
    }

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout>;

    const runCycle = () => {
      timerId = setTimeout(() => {
        if (cancelled) return;
        setPhase("exiting");

        timerId = setTimeout(() => {
          if (cancelled) return;
          setWordIndex((prev) => (prev + 1) % WORDS.length);
          setPhase("entering");

          // Allow one frame at the entering offset before animating to visible
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (cancelled) return;
              setPhase("visible");
              runCycle();
            });
          });
        }, TRANSITION_MS * 0.65);
      }, HOLD_MS);
    };

    runCycle();

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [reduced]);

  const currentWord = WORDS[wordIndex];

  const wordTransform = reduced
    ? "translateY(0)"
    : phase === "exiting"
    ? "translateY(-45%)"
    : phase === "entering"
    ? "translateY(45%)"
    : "translateY(0)";

  const wordOpacity = reduced
    ? 1
    : phase === "exiting" || phase === "entering"
    ? 0
    : 1;

  const wordTransition = reduced
    ? "none"
    : phase === "exiting"
    ? `transform ${Math.round(TRANSITION_MS * 0.65)}ms cubic-bezier(0.4, 0, 1, 1), opacity ${Math.round(TRANSITION_MS * 0.55)}ms ease-in`
    : `transform ${TRANSITION_MS}ms cubic-bezier(0.16, 1, 0.3, 1), opacity ${Math.round(TRANSITION_MS * 0.85)}ms ease-out`;

  return (
    <section
      aria-label="Your future in technology"
      className="relative w-full py-16 sm:py-20 md:py-24 bg-bg-base border-b border-border-sharp overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <h2
          className="font-display font-black uppercase tracking-tight text-white leading-[1.1] text-center flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-2 select-none"
          style={{ fontSize: "clamp(1.85rem, 4.8vw, 4.25rem)" }}
        >
          <span className="whitespace-nowrap">YOUR FUTURE IN</span>

          {/* Solid #00E52B highlight box that smoothly resizes to fit the current word */}
          <span
            className="relative inline-flex items-center justify-center bg-[#00E52B] text-black font-black overflow-hidden align-middle rounded-[3px] border-0 outline-none"
            style={{
              width: boxWidth !== null ? `${boxWidth}px` : "auto",
              transition: reduced
                ? "none"
                : `width ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
            }}
          >
            {/* Hidden sizer with identical padding & typography to measure exact target width */}
            <span
              ref={measureRef}
              aria-hidden="true"
              className="invisible whitespace-nowrap pointer-events-none px-3 sm:px-4 py-0.5 sm:py-1"
            >
              {currentWord}
            </span>

            {/* Visible animated word */}
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap px-3 sm:px-4 py-0.5 sm:py-1 text-black font-black"
              style={{
                opacity: wordOpacity,
                transform: wordTransform,
                transition: wordTransition,
              }}
            >
              {currentWord}
            </span>
          </span>
        </h2>
      </div>
    </section>
  );
}
