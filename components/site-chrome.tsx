import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Globe2, ShieldCheck } from "lucide-react";
import type { HomeContent, SiteSettings } from "../lib/schemas";
import { fill, localeNames, locales, localizeCopy, type Locale } from "../lib/locale";
import { ui } from "../lib/ui-copy";
import { shouldShowAdminDashboardLink } from "../lib/admin-environment";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../lib/ui-classes";
import { BrandMark } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";

type PublicHeaderProps = {
  locale: Locale;
  home: HomeContent;
  /** The current page's path after the locale (e.g. "/services"), so the language menu stays on this page. */
  localePath?: string;
};

/** Language menu: a native <details> disclosure, so it works without JavaScript. */
export function LocaleSwitch({
  locale,
  path = "",
}: {
  locale: Locale;
  path?: string;
}) {
  return (
    <details className="locale-menu relative">
      <summary className={`${BUTTON_SECONDARY} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <Globe2 className="h-4 w-4" aria-hidden />
        <span className="sr-only">{ui(locale).chrome.language}: </span>
        <span>{locale.toUpperCase()}</span>
        <ChevronDown className="locale-menu-chevron h-3.5 w-3.5" aria-hidden />
      </summary>
      <ul className="locale-menu-list">
        {locales.map((target) => (
          <li key={target}>
            <Link
              href={`/${target}${path}`}
              hrefLang={target}
              lang={target}
              aria-current={target === locale ? "true" : undefined}
              className="locale-menu-item"
            >
              <span>{localeNames[target]}</span>
              {target === locale ? <Check className="h-4 w-4 text-[var(--accent-strong)]" aria-hidden /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function PublicHeader({ locale, home, localePath = "" }: PublicHeaderProps) {
  const base = `/${locale}`;
  const copy = ui(locale).chrome;
  const navItems = [
    { key: "work", label: home.nav.work, href: `${base}/work` },
    { key: "services", label: home.nav.services, href: `${base}/services` },
    { key: "process", label: home.nav.process, href: `${base}#process` },
    { key: "about", label: home.nav.about, href: `${base}/about` },
    { key: "contact", label: home.nav.contact, href: `${base}/contact` },
  ] as const;

  return (
    <header className="site-header sticky top-0 z-30 backdrop-blur-md">
      <div className="shell py-3 lg:py-4">
        <div className="flex items-center justify-between gap-4">
          <Link
            href={base}
            className="flex min-h-11 items-center gap-3 rounded-full pe-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-strong)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
          >
            <BrandMark className="h-11 w-11 shrink-0" />
            <div className="leading-tight">
              <p className="text-base font-bold tracking-[-0.02em] text-[var(--foreground)]">Majoolify</p>
              <p className="text-xs text-[var(--muted)]">{copy.tagline}</p>
            </div>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-5 text-sm text-[var(--muted)] lg:flex">
            {navItems.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 py-1 font-medium transition hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <a href={`${base}#contact`} className={BUTTON_PRIMARY}>
                {copy.startProject}
              </a>
            </div>
            <ThemeToggle labels={ui(locale).theme} />
            <LocaleSwitch locale={locale} path={localePath} />
            {shouldShowAdminDashboardLink() ? (
              <div className="hidden md:block">
                <Link
                  href="/admin"
                  className={BUTTON_SECONDARY}
                >
                  Admin
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Sections"
          className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:hidden"
        >
          {navItems.map((item) => (
            <a
              key={item.key}
              href={item.href}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-strong)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="header-progress" aria-hidden />
    </header>
  );
}

export function PublicFooter({
  locale,
  site,
}: {
  locale: Locale;
  site: SiteSettings;
}) {
  const copy = ui(locale).chrome;
  const footerLinks = [
    { label: copy.footerWork, href: `/${locale}/work` },
    { label: copy.footerServices, href: `/${locale}/services` },
    { label: copy.footerAbout, href: `/${locale}/about` },
    { label: copy.footerContact, href: `/${locale}/contact` },
    { label: copy.footerPrivacy, href: `/${locale}/privacy` },
  ];

  return (
    <footer className="mt-24 border-t border-[var(--border)] pb-10 pt-10">
      <div className="shell flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <p className="text-2xl font-bold tracking-[-0.03em]">Majoolify</p>
          <p className="mt-3 text-pretty text-sm leading-6 text-[var(--muted)]">
            {localizeCopy(site.brand.legalBlurb, locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {footerLinks.map((link) => (
            <Link key={link.href} href={link.href} className={BUTTON_SECONDARY}>
              {link.label}
            </Link>
          ))}
          {site.socials.map((social) => (
            <a
              key={social.href}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON_SECONDARY}
            >
              {social.label}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          ))}
        </div>
      </div>
      <div className="shell mt-6 flex flex-col gap-3 text-xs text-[var(--muted)] md:flex-row md:items-center md:justify-between">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            © {new Date().getFullYear()} {site.brand.legalName}
          </span>
          <Link
            href={`/${locale}/privacy#analytics`}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-[var(--foreground)]"
          >
            {copy.analyticsSettings}
          </Link>
        </p>
        <p className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" />
          {fill(copy.registered, { country: copy.country })}
        </p>
      </div>
    </footer>
  );
}
