export interface SttCallbacks {
  onStart?: () => void;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (code: string, userMessage: string) => void;
  onEnd?: () => void;
}

export interface TtsBoundaryInfo {
  charIndex: number;
  charLength: number;
  spokenText: string;
}

export interface TtsCallbacks {
  onStart?: () => void;
  onBoundary?: (info: TtsBoundaryInfo) => void;
  onEnd?: () => void;
  onError?: (userMessage: string) => void;
}

export interface SpeechToTextProvider {
  readonly id: string;
  isSupported: () => boolean;
  start: (callbacks: SttCallbacks) => boolean;
  stop: () => void;
  abort: () => void;
}

export interface TextToSpeechProvider {
  readonly id: string;
  isSupported: () => boolean;
  speak: (text: string, callbacks?: TtsCallbacks) => boolean;
  stop: () => void;
}

interface BrowserSpeechRecognitionResultItem {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionResultItem;
}

interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface BrowserSpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " code snippet ")
    .replace(/\[Source\s+\d+\]/gi, "")
    .replace(/[*_`~#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function mapSpeechErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Please allow microphone access in your browser settings or continue using text input.";
    case "no-speech":
      return "No speech was detected. Please try speaking again or type your answer.";
    case "audio-capture":
      return "No working microphone was found. Check your audio device or continue with text input.";
    case "network":
      return "Speech recognition network error. Retry voice input or continue with text input.";
    case "aborted":
      return "Voice input was stopped.";
    default:
      return "Speech recognition encountered an error. You can retry or continue with text input.";
  }
}

/**
 * Default browser-native Speech-to-Text provider.
 * Replaceable with future server/cloud STT providers via the SpeechToTextProvider interface.
 */
export function createBrowserSttProvider(lang = "en-US"): SpeechToTextProvider {
  let recognition: BrowserSpeechRecognitionInstance | null = null;

  return {
    id: "browser-speech-recognition",
    isSupported: () => getSpeechRecognitionCtor() !== null,
    start(callbacks: SttCallbacks): boolean {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        callbacks.onError?.(
          "unsupported",
          "Voice input is not supported in this browser. Please use Chrome/Edge or continue with text input."
        );
        return false;
      }

      if (recognition) {
        try {
          recognition.abort();
        } catch {}
        recognition = null;
      }

      const instance = new Ctor();
      instance.lang = lang;
      instance.continuous = true;
      instance.interimResults = true;

      let finalAccumulated = "";

      instance.onstart = () => {
        callbacks.onStart?.();
      };

      instance.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let interim = "";
        const startIdx = event.resultIndex ?? 0;
        for (let i = startIdx; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? "";
          if (result.isFinal) {
            finalAccumulated += `${transcript} `;
          } else {
            interim += transcript;
          }
        }
        const combined = `${finalAccumulated}${interim}`.trim();
        if (combined) {
          callbacks.onInterim?.(combined);
        }
        if (finalAccumulated.trim()) {
          callbacks.onFinal?.(finalAccumulated.trim());
        }
      };

      instance.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        callbacks.onError?.(event.error, mapSpeechErrorMessage(event.error));
      };

      instance.onend = () => {
        recognition = null;
        callbacks.onEnd?.();
      };

      recognition = instance;
      try {
        instance.start();
        return true;
      } catch {
        recognition = null;
        callbacks.onError?.(
          "start-failed",
          "Could not start microphone capture. Please retry or use text input."
        );
        return false;
      }
    },
    stop() {
      if (!recognition) return;
      try {
        recognition.stop();
      } catch {}
    },
    abort() {
      if (!recognition) return;
      try {
        recognition.abort();
      } catch {}
      recognition = null;
    },
  };
}

/**
 * Default browser-native Text-to-Speech provider.
 * Replaceable with future neural TTS providers via the TextToSpeechProvider interface.
 */
export function createBrowserTtsProvider(options?: {
  rate?: number;
  pitch?: number;
  lang?: string;
}): TextToSpeechProvider {
  const getSynth = () =>
    typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis
      : null;

  return {
    id: "browser-speech-synthesis",
    isSupported: () => getSynth() !== null,
    speak(text: string, callbacks?: TtsCallbacks): boolean {
      const synth = getSynth();
      if (!synth) {
        callbacks?.onError?.(
          "Text-to-speech is not supported in this browser. Responses remain visible as text."
        );
        return false;
      }

      const clean = sanitizeTextForSpeech(text);
      if (!clean) return false;

      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = options?.lang ?? "en-US";
        utterance.rate = options?.rate ?? 1.0;
        utterance.pitch = options?.pitch ?? 1.0;

        const voices = synth.getVoices();
        const englishVoices = voices.filter((v) =>
          v.lang.toLowerCase().startsWith("en")
        );
        const preferred =
          englishVoices.find((v) =>
            /(jenny|aria|samantha|victoria|karen|zira|google us english|natural)/i.test(
              v.name
            )
          ) ?? englishVoices[0];
        if (preferred) {
          utterance.voice = preferred;
        }

        utterance.onstart = () => callbacks?.onStart?.();
        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (typeof event.charIndex === "number") {
            callbacks?.onBoundary?.({
              charIndex: event.charIndex,
              charLength:
                typeof event.charLength === "number" && event.charLength > 0
                  ? event.charLength
                  : 1,
              spokenText: clean,
            });
          }
        };
        utterance.onend = () => callbacks?.onEnd?.();
        utterance.onerror = () => callbacks?.onEnd?.();

        synth.speak(utterance);
        return true;
      } catch {
        callbacks?.onError?.("Could not play interviewer audio.");
        return false;
      }
    },
    stop() {
      const synth = getSynth();
      if (!synth) return;
      try {
        synth.cancel();
      } catch {}
    },
  };
}
