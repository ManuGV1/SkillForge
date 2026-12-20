export const COOKIE_CONSENT_COOKIE_NAME = "sf_cookie_consent";
export const COOKIE_CONSENT_VERSION = 1;
export const COOKIE_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
export const ANALYTICS_VISITOR_ID_KEY = "sf_vid";

export const COOKIE_CONSENT_CHANGE_EVENT = "skillforge:cookie-consent-changed";
export const OPEN_COOKIE_SETTINGS_EVENT = "skillforge:open-cookie-settings";

export interface CookieConsentPreferences {
  version: number;
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

/**
 * Safely parse and validate a raw `sf_cookie_consent` cookie value.
 * Returns null if missing, malformed, or from an older incompatible schema version.
 */
export function parseCookieConsent(
  raw: string | null | undefined
): CookieConsentPreferences | null {
  if (!raw) return null;

  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded) as unknown;
    if (!parsed || typeof parsed !== "object") return null;

    const record = parsed as Record<string, unknown>;
    if (record.version !== COOKIE_CONSENT_VERSION) return null;
    if (typeof record.analytics !== "boolean") return null;
    if (typeof record.updatedAt !== "string" || !record.updatedAt) return null;

    return {
      version: COOKIE_CONSENT_VERSION,
      essential: true,
      analytics: record.analytics,
      updatedAt: record.updatedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Extract a named cookie's raw value from a Cookie header or `document.cookie` string.
 */
export function getRawCookieValue(
  cookieString: string | null | undefined,
  name: string
): string | null {
  if (!cookieString) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cookieString.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? match[1] : null;
}

/**
 * Server-safe helper to read consent preferences from an HTTP Cookie header.
 */
export function getCookieConsentFromHeader(
  cookieHeader: string | null | undefined
): CookieConsentPreferences | null {
  const raw = getRawCookieValue(cookieHeader, COOKIE_CONSENT_COOKIE_NAME);
  return parseCookieConsent(raw);
}

/**
 * Read the raw serialized consent cookie on the client (for useSyncExternalStore).
 */
export function readRawCookieConsentClient(): string | null {
  if (typeof document === "undefined") return null;
  return getRawCookieValue(document.cookie, COOKIE_CONSENT_COOKIE_NAME);
}

/**
 * Read parsed consent preferences on the client.
 */
export function readCookieConsentClient(): CookieConsentPreferences | null {
  return parseCookieConsent(readRawCookieConsentClient());
}

/**
 * Remove optional analytics identifiers stored in the browser when consent is declined or revoked.
 */
export function clearOptionalAnalyticsStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ANALYTICS_VISITOR_ID_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

/**
 * Persist the user's cookie consent choice, enforce immediate cleanup when analytics is disabled,
 * and notify subscribers in the current tab.
 */
export function writeCookieConsentClient(
  analytics: boolean
): CookieConsentPreferences {
  const preferences: CookieConsentPreferences = {
    version: COOKIE_CONSENT_VERSION,
    essential: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };

  if (typeof document !== "undefined") {
    const encoded = encodeURIComponent(JSON.stringify(preferences));
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${COOKIE_CONSENT_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${COOKIE_CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
  }

  if (!analytics) {
    clearOptionalAnalyticsStorage();
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<CookieConsentPreferences>(COOKIE_CONSENT_CHANGE_EVENT, {
        detail: preferences,
      })
    );
  }

  return preferences;
}

/**
 * Dispatch a global event to open the Cookie Settings dialog from any component.
 */
export function triggerOpenCookieSettings(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  }
}
