import Link from "next/link";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../lib/ui-classes";

// 404 pages receive no locale, so this offers both languages.
export function NotFoundContent() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-20">
      <div className="max-w-xl text-center">
        <p className="section-kicker">404</p>
        <h1 className="display-title mt-6">This page doesn&rsquo;t exist.</h1>
        <p className="mt-5 text-pretty text-lg leading-8 text-[var(--muted)]">
          The link may be old, or the page has moved.{" "}
          <span lang="fr">Cette page n&rsquo;existe pas ou a été déplacée.</span>
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/en" className={BUTTON_PRIMARY}>
            Back to Majoolify
          </Link>
          <Link href="/fr" lang="fr" className={BUTTON_SECONDARY}>
            Retour à l&rsquo;accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
