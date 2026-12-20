"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createBrowserSttProvider,
  createBrowserTtsProvider,
  type SpeechToTextProvider,
  type TextToSpeechProvider,
  type TtsBoundaryInfo,
} from "./voiceService";

export interface SpeechBoundaryState extends TtsBoundaryInfo {
  tick: number;
}

export type InterviewVoiceState =
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "error";

export interface UseInterviewVoiceOptions {
  onSubmitAnswer: (transcript: string) => Promise<void>;
  sttProvider?: SpeechToTextProvider;
  ttsProvider?: TextToSpeechProvider;
}

export function useInterviewVoice({
  onSubmitAnswer,
  sttProvider,
  ttsProvider,
}: UseInterviewVoiceOptions) {
  const sttRef = useRef<SpeechToTextProvider>(
    sttProvider ?? createBrowserSttProvider("en-US")
  );
  const ttsRef = useRef<TextToSpeechProvider>(
    ttsProvider ?? createBrowserTtsProvider({ rate: 1.0, pitch: 1.0, lang: "en-US" })
  );

  const [voiceState, setVoiceState] = useState<InterviewVoiceState>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSpeakingMessageId, setActiveSpeakingMessageId] = useState<string | null>(null);
  const [speechBoundary, setSpeechBoundary] = useState<SpeechBoundaryState | null>(null);

  const [sttSupported] = useState<boolean>(() =>
    (sttProvider ?? createBrowserSttProvider("en-US")).isSupported()
  );
  const [ttsSupported] = useState<boolean>(() =>
    (ttsProvider ?? createBrowserTtsProvider()).isSupported()
  );

  const transcriptRef = useRef("");
  const submittingRef = useRef(false);
  const submitOnEndRef = useRef(false);
  const lastSpokenIdRef = useRef<string | null>(null);
  const boundaryTickRef = useRef(0);

  const stopSpeaking = useCallback(() => {
    ttsRef.current.stop();
    setActiveSpeakingMessageId(null);
    setSpeechBoundary(null);
    setVoiceState((prev) => (prev === "speaking" ? "idle" : prev));
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        ttsRef.current.stop();
        setActiveSpeakingMessageId(null);
        setSpeechBoundary(null);
        setVoiceState((state) => (state === "speaking" ? "idle" : state));
      }
      return next;
    });
  }, []);

  const speakMessage = useCallback(
    (
      messageId: string,
      text: string,
      options?: { force?: boolean; onEnd?: () => void }
    ) => {
      if (isMuted || !ttsRef.current.isSupported()) {
        return;
      }
      if (!options?.force && lastSpokenIdRef.current === messageId) return;

      lastSpokenIdRef.current = messageId;
      setErrorMessage(null);
      setSpeechBoundary(null);

      const started = ttsRef.current.speak(text, {
        onStart: () => {
          setActiveSpeakingMessageId(messageId);
          setVoiceState("speaking");
        },
        onBoundary: (info) => {
          boundaryTickRef.current += 1;
          setSpeechBoundary({ ...info, tick: boundaryTickRef.current });
        },
        onEnd: () => {
          setActiveSpeakingMessageId(null);
          setSpeechBoundary(null);
          setVoiceState((prev) => (prev === "speaking" ? "idle" : prev));
          options?.onEnd?.();
        },
        onError: (msg) => {
          setActiveSpeakingMessageId(null);
          setSpeechBoundary(null);
          setErrorMessage(msg);
          setVoiceState("idle");
          options?.onEnd?.();
        },
      });
      if (!started) {
        setActiveSpeakingMessageId(null);
        setSpeechBoundary(null);
        setVoiceState("idle");
        options?.onEnd?.();
      }
    },
    [isMuted]
  );

  const submitTranscript = useCallback(
    async (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned || submittingRef.current) return;

      submittingRef.current = true;
      setVoiceState("processing");
      setErrorMessage(null);

      try {
        await onSubmitAnswer(cleaned);
        transcriptRef.current = "";
        setLiveTranscript("");
        setVoiceState((prev) => (prev === "processing" ? "idle" : prev));
      } catch {
        setErrorMessage(
          "Could not submit your spoken answer. Please retry or use text input."
        );
        setVoiceState("error");
      } finally {
        submittingRef.current = false;
      }
    },
    [onSubmitAnswer]
  );

  const startListening = useCallback(() => {
    if (submittingRef.current) return;

    // Interrupt interviewer immediately if speaking
    ttsRef.current.stop();
    setActiveSpeakingMessageId(null);
    setSpeechBoundary(null);
    setErrorMessage(null);
    transcriptRef.current = "";
    setLiveTranscript("");
    submitOnEndRef.current = false;

    const started = sttRef.current.start({
      onStart: () => {
        setVoiceState("listening");
      },
      onInterim: (text) => {
        transcriptRef.current = text;
        setLiveTranscript(text);
      },
      onFinal: (text) => {
        transcriptRef.current = text;
        setLiveTranscript(text);
      },
      onError: (code, msg) => {
        if (code === "aborted") {
          setVoiceState("idle");
          return;
        }
        submitOnEndRef.current = false;
        setErrorMessage(msg);
        setVoiceState("error");
      },
      onEnd: () => {
        if (submitOnEndRef.current) {
          submitOnEndRef.current = false;
          const captured = transcriptRef.current.trim();
          if (captured) {
            void submitTranscript(captured);
          } else {
            setErrorMessage(
              "No speech was captured. Please retry speaking or type your answer."
            );
            setVoiceState("error");
          }
          return;
        }
        setVoiceState((prev) => (prev === "listening" ? "idle" : prev));
      },
    });

    if (!started) {
      setVoiceState("error");
    }
  }, [submitTranscript]);

  const stopAndSubmit = useCallback(() => {
    if (voiceState !== "listening") return;
    submitOnEndRef.current = true;
    sttRef.current.stop();
  }, [voiceState]);

  const cancelListening = useCallback(() => {
    submitOnEndRef.current = false;
    transcriptRef.current = "";
    setLiveTranscript("");
    sttRef.current.abort();
    setVoiceState((prev) => (prev === "listening" ? "idle" : prev));
  }, []);

  const retryListening = useCallback(() => {
    setErrorMessage(null);
    startListening();
  }, [startListening]);

  const resetVoice = useCallback(() => {
    submitOnEndRef.current = false;
    sttRef.current.abort();
    ttsRef.current.stop();
    transcriptRef.current = "";
    lastSpokenIdRef.current = null;
    setLiveTranscript("");
    setErrorMessage(null);
    setActiveSpeakingMessageId(null);
    setSpeechBoundary(null);
    setVoiceState("idle");
  }, []);

  useEffect(() => {
    const stt = sttRef.current;
    const tts = ttsRef.current;
    return () => {
      stt.abort();
      tts.stop();
    };
  }, []);

  return useMemo(
    () => ({
      voiceState,
      sttSupported,
      ttsSupported,
      isMuted,
      liveTranscript,
      errorMessage,
      activeSpeakingMessageId,
      speechBoundary,
      startListening,
      stopAndSubmit,
      cancelListening,
      stopSpeaking,
      toggleMute,
      retryListening,
      speakMessage,
      resetVoice,
    }),
    [
      voiceState,
      sttSupported,
      ttsSupported,
      isMuted,
      liveTranscript,
      errorMessage,
      activeSpeakingMessageId,
      speechBoundary,
      startListening,
      stopAndSubmit,
      cancelListening,
      stopSpeaking,
      toggleMute,
      retryListening,
      speakMessage,
      resetVoice,
    ]
  );
}
