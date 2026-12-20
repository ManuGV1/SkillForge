"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  COOKIE_CONSENT_CHANGE_EVENT,
  OPEN_COOKIE_SETTINGS_EVENT,
  parseCookieConsent,
  readRawCookieConsentClient,
  triggerOpenCookieSettings,
  writeCookieConsentClient,
  type CookieConsentPreferences,
} from "@/lib/cookies/cookieConsent";
import {
  CookieConsentBanner,
  CookiePreferencesModal,
} from "@/components/cookies/CookieConsentBanner";

interface CookieConsentContextValue {
  consent: CookieConsentPreferences | null;
  isHydrated: boolean;
  analyticsAllowed: boolean;
  isBannerVisible: boolean;
  isModalOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (prefs: { analytics: boolean }) => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(
  null
);

// Distinguishes SSR / pre-hydration from "hydrated with no cookie set" (null).
const SERVER_UNHYDRATED = "__sf_unhydrated__";

function subscribeToConsent(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(COOKIE_CONSENT_CHANGE_EVENT, handler);
  window.addEventListener("focus", handler);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_CHANGE_EVENT, handler);
    window.removeEventListener("focus", handler);
  };
}

function getClientConsentSnapshot(): string | null {
  return readRawCookieConsentClient();
}

function getServerConsentSnapshot(): string {
  return SERVER_UNHYDRATED;
}

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const rawSnapshot = useSyncExternalStore(
    subscribeToConsent,
    getClientConsentSnapshot,
    getServerConsentSnapshot
  );

  const isHydrated = rawSnapshot !== SERVER_UNHYDRATED;
  const consent = useMemo(
    () => (isHydrated ? parseCookieConsent(rawSnapshot) : null),
    [isHydrated, rawSnapshot]
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openSettings = useCallback(() => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
    setIsModalOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setIsModalOpen(false);
    const trigger = lastTriggerRef.current;
    if (trigger && typeof window !== "undefined") {
      window.setTimeout(() => {
        if (document.contains(trigger)) {
          trigger.focus();
        }
      }, 0);
    }
  }, []);

  const acceptAll = useCallback(() => {
    writeCookieConsentClient(true);
    closeSettings();
  }, [closeSettings]);

  const rejectOptional = useCallback(() => {
    writeCookieConsentClient(false);
    closeSettings();
  }, [closeSettings]);

  const savePreferences = useCallback(
    (prefs: { analytics: boolean }) => {
      writeCookieConsentClient(Boolean(prefs.analytics));
      closeSettings();
    },
    [closeSettings]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOpenEvent = () => openSettings();
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenEvent);
    };
  }, [openSettings]);

  const analyticsAllowed = isHydrated && consent?.analytics === true;
  const isBannerVisible = isHydrated && consent === null && !isModalOpen;

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent,
      isHydrated,
      analyticsAllowed,
      isBannerVisible,
      isModalOpen,
      openSettings,
      closeSettings,
      acceptAll,
      rejectOptional,
      savePreferences,
    }),
    [
      consent,
      isHydrated,
      analyticsAllowed,
      isBannerVisible,
      isModalOpen,
      openSettings,
      closeSettings,
      acceptAll,
      rejectOptional,
      savePreferences,
    ]
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
      {isBannerVisible && (
        <CookieConsentBanner
          onAcceptAll={acceptAll}
          onRejectOptional={rejectOptional}
          onManageCookies={openSettings}
        />
      )}
      {isModalOpen && (
        <CookiePreferencesModal
          initialAnalytics={consent?.analytics ?? false}
          hasSavedConsent={consent !== null}
          onClose={closeSettings}
          onAcceptAll={acceptAll}
          onRejectOptional={rejectOptional}
          onSavePreferences={savePreferences}
        />
      )}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error(
      "useCookieConsent must be used within a CookieConsentProvider."
    );
  }
  return ctx;
}

export function CookieSettingsButton({
  className,
  children = "Cookie Settings",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={triggerOpenCookieSettings}
      className={
        className ??
        "font-sans text-sm text-text-dim hover:text-primary transition-colors duration-150 cursor-pointer text-left"
      }
    >
      {children}
    </button>
  );
}
