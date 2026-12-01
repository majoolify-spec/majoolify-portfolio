/**
 * Analytics configuration and event helpers.
 *
 * - Google Analytics 4 loads only after the visitor allows it (it sets cookies).
 * - Umami (cookieless) runs unless the visitor declined, sends Global Privacy Control,
 *   or is on a local/automated browser.
 * Both are off until their NEXT_PUBLIC_* ID is set, so previews and local runs stay clean.
 */

export type AnalyticsConsent = "granted" | "denied" | null;

const rawGa4Id = (process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ?? "").trim();
const rawUmamiId = (process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ?? "").trim();

export const GA4_MEASUREMENT_ID = /^G-[A-Z0-9]{6,}$/i.test(rawGa4Id) ? rawGa4Id : "";
export const UMAMI_WEBSITE_ID = /^[0-9a-f-]{36}$/i.test(rawUmamiId) ? rawUmamiId : "";

export const CONSENT_STORAGE_KEY = "majoolify.analytics-consent";
export const CONSENT_CHANGE_EVENT = "majoolify:analytics-consent-change";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    umami?: { track: (event: string, data?: Record<string, string | number>) => void };
  }
}

export function readAnalyticsConsent(): AnalyticsConsent {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, consent);
  } catch {
    // Storage blocked: GA stays off because every loader needs the saved grant.
  }
  // A visitor who withdraws consent mid-visit stops GA from storing anything further.
  window.gtag?.("consent", "update", {
    analytics_storage: consent,
  });
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: consent }));
}

/** True when cookieless analytics must not run for this visitor. */
export function isCookielessBlocked(): boolean {
  if (typeof window === "undefined") return true;
  if (readAnalyticsConsent() === "denied") return true;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true) return true;
  if (/Lighthouse|HeadlessChrome/i.test(nav.userAgent)) return true;
  return LOCAL_HOSTNAMES.has(window.location.hostname.toLowerCase());
}

/** Record a key event. Never throws: analytics must not break the page. */
export function trackEvent(name: string, params: Record<string, string | number> = {}) {
  if (typeof window === "undefined") return;
  try {
    if (GA4_MEASUREMENT_ID && readAnalyticsConsent() === "granted") {
      window.gtag?.("event", name, params);
    }
    if (UMAMI_WEBSITE_ID && !isCookielessBlocked()) {
      window.umami?.track(name, params);
    }
  } catch {
    // Ignore blocked or half-loaded analytics clients.
  }
}
