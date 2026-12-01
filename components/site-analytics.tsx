"use client";

import Script from "next/script";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Locale } from "../lib/locale";
import {
  CONSENT_CHANGE_EVENT,
  GA4_MEASUREMENT_ID,
  UMAMI_WEBSITE_ID,
  type AnalyticsConsent,
  isCookielessBlocked,
  readAnalyticsConsent,
  setAnalyticsConsent,
} from "../lib/analytics";

const copy = {
  en: {
    banner: "May I use Google Analytics cookies to see which pages are useful? Nothing is shared for advertising.",
    privacy: "Privacy",
    allow: "Allow",
    decline: "Decline",
    label: "Analytics consent",
    current: { granted: "Analytics allowed.", denied: "Analytics declined.", none: "No choice saved yet." },
  },
  fr: {
    banner: "Puis-je utiliser les cookies Google Analytics pour voir quelles pages sont utiles ? Rien n’est partagé à des fins publicitaires.",
    privacy: "Confidentialité",
    allow: "Accepter",
    decline: "Refuser",
    label: "Consentement aux mesures d’audience",
    current: { granted: "Mesure d’audience acceptée.", denied: "Mesure d’audience refusée.", none: "Aucun choix enregistré." },
  },
} as const;

// Both answers share one style so neither is nudged.
const CHOICE_CLASS =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--background)] px-4 text-sm font-semibold text-[var(--foreground)] transition hover:border-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-strong)] sm:flex-none aria-pressed:border-[var(--foreground)] aria-pressed:bg-[var(--foreground)] aria-pressed:text-[var(--background)]";

function subscribeToConsent(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The saved answer; `undefined` on the server and during hydration, before storage can be read. */
function useConsent(): AnalyticsConsent | undefined {
  return useSyncExternalStore(subscribeToConsent, readAnalyticsConsent, () => undefined);
}

/** Loads the configured analytics and asks for GA consent once. Rendered by the public root layout. */
export function SiteAnalytics({ locale }: { locale: Locale }) {
  const consent = useConsent();
  const hasRead = consent !== undefined;
  const cookielessAllowed = Boolean(UMAMI_WEBSITE_ID) && hasRead && !isCookielessBlocked();

  const t = copy[locale];
  const showBanner = Boolean(GA4_MEASUREMENT_ID) && consent === null;

  return (
    <>
      {GA4_MEASUREMENT_ID && consent === "granted" ? (
        <>
          <Script
            id="ga4-loader"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('js',new Date());gtag('config','${GA4_MEASUREMENT_ID}');`}
          </Script>
        </>
      ) : null}

      {cookielessAllowed ? (
        <Script
          id="umami"
          src="https://cloud.umami.is/script.js"
          strategy="lazyOnload"
          data-website-id={UMAMI_WEBSITE_ID}
          data-exclude-search="true"
        />
      ) : null}

      {showBanner ? (
        <aside aria-label={t.label} className="consent-banner sm:flex sm:items-center sm:gap-4">
          <p className="text-sm leading-6 sm:flex-1">
            {t.banner}{" "}
            <Link href={`/${locale}/privacy#analytics`} className="underline underline-offset-4">
              {t.privacy}
            </Link>
          </p>
          <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
            <button type="button" className={CHOICE_CLASS} onClick={() => setAnalyticsConsent("denied")}>
              {t.decline}
            </button>
            <button type="button" className={CHOICE_CLASS} onClick={() => setAnalyticsConsent("granted")}>
              {t.allow}
            </button>
          </div>
        </aside>
      ) : null}
    </>
  );
}

/** Lets a visitor change their analytics answer at any time (privacy page). */
export function AnalyticsConsentControls({ locale }: { locale: Locale }) {
  const consent = useConsent();
  const t = copy[locale];

  return (
    <div>
      <p className="text-sm text-[var(--muted)]" role="status" aria-live="polite">
        {consent ? t.current[consent] : t.current.none}
      </p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t.label}>
        <button
          type="button"
          className={CHOICE_CLASS}
          aria-pressed={consent === "granted"}
          onClick={() => setAnalyticsConsent("granted")}
        >
          {t.allow}
        </button>
        <button
          type="button"
          className={CHOICE_CLASS}
          aria-pressed={consent === "denied"}
          onClick={() => setAnalyticsConsent("denied")}
        >
          {t.decline}
        </button>
      </div>
    </div>
  );
}
