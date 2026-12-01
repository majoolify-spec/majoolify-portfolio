import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  Database,
  FlaskConical,
  Languages,
  MapPin,
  PenTool,
  Puzzle,
  Rocket,
  Smartphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { localizeCopy, type Locale } from "../lib/locale";
import type { Capability, SiteSettings } from "../lib/schemas";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../lib/ui-classes";

const CAPABILITY_ICONS: Record<string, LucideIcon> = {
  "product-design": PenTool,
  frontend: Code2,
  backend: Database,
  extensions: Puzzle,
  mobile: Smartphone,
  ai: Sparkles,
  quality: FlaskConical,
  launch: Rocket,
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Portrait (or monogram until a photo is added), name, role and how to reach Ahmed. */
export function ProfileCard({
  site,
  locale,
  showAboutLink = false,
}: {
  site: SiteSettings;
  locale: Locale;
  showAboutLink?: boolean;
}) {
  const { profile, brand, contact } = site;
  const en = locale === "en";
  const languages = profile.languages.map((language) => localizeCopy(language, locale)).join(" · ");
  const profiles = site.socials.filter((social) => social.href.startsWith("http"));

  return (
    <div className="glass-panel min-w-0 rounded-[1.5rem] p-6 md:p-7">
      <div className="flex items-center gap-4">
        {profile.portrait ? (
          <Image
            src={profile.portrait.src}
            alt={profile.portrait.alt}
            width={profile.portrait.width}
            height={profile.portrait.height}
            className="h-20 w-20 shrink-0 rounded-2xl border border-[var(--border)] object-cover"
            sizes="80px"
          />
        ) : (
          <div
            aria-hidden
            className="profile-monogram grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-2xl font-bold tracking-[-0.04em]"
          >
            {initials(brand.founder)}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xl font-bold tracking-[-0.02em]">{brand.founder}</p>
          <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{localizeCopy(profile.role, locale)}</p>
        </div>
      </div>

      <p className="eyebrow-badge mt-6 w-fit">
        <span className="live-dot" aria-hidden />
        {en ? "Open to new projects" : "Disponible pour de nouveaux projets"}
      </p>

      <ul className="mt-6 space-y-3 text-sm leading-6 text-[var(--muted)]">
        <li className="flex gap-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-strong)]" aria-hidden />
          <span>{brand.location}</span>
        </li>
        <li className="flex gap-3">
          <Languages className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-strong)]" aria-hidden />
          <span>
            <span className="sr-only">{en ? "Languages: " : "Langues : "}</span>
            {languages}
          </span>
        </li>
      </ul>

      <div className="mt-6 flex flex-wrap gap-2">
        <a href={`mailto:${contact.email}`} className={BUTTON_PRIMARY}>
          {en ? "Email me" : "M’écrire"}
        </a>
        {profiles.map((social) => (
          <a
            key={social.href}
            href={social.href}
            target="_blank"
            rel="noopener noreferrer me"
            className={BUTTON_SECONDARY}
          >
            {social.label}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        ))}
      </div>

      {showAboutLink ? (
        <Link
          href={`/${locale}/about`}
          className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--accent-strong)] hover:underline"
        >
          {en ? "More about me" : "En savoir plus sur moi"}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/** Label/value pairs such as location, output and response time. */
export function ProfileFacts({ site, locale }: { site: SiteSettings; locale: Locale }) {
  if (site.profile.facts.length === 0) return null;

  return (
    <dl className="profile-facts">
      {site.profile.facts.map((fact) => (
        <div key={fact.label.en}>
          <dt className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">{localizeCopy(fact.label, locale)}</dt>
          <dd className="mt-1.5 font-semibold leading-snug">{localizeCopy(fact.value, locale)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What Ahmed can do, grouped by discipline, with the tools behind each. */
export function CapabilityGrid({
  capabilities,
  locale,
  headingLevel = "h3",
}: {
  capabilities: Capability[];
  locale: Locale;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;

  return (
    <ul className="capability-grid">
      {capabilities.map((capability) => {
        const Icon = CAPABILITY_ICONS[capability.slug] ?? Sparkles;
        return (
          <li key={capability.slug} className="capability-card">
            <span className="capability-icon" aria-hidden>
              <Icon className="h-5 w-5" />
            </span>
            <Heading className="mt-5 text-lg font-bold leading-tight tracking-[-0.02em]">
              {localizeCopy(capability.title, locale)}
            </Heading>
            <p className="mt-2.5 flex-1 text-pretty text-sm leading-6 text-[var(--muted)]">
              {localizeCopy(capability.summary, locale)}
            </p>
            <ul className="mt-5 flex flex-wrap gap-1.5" aria-label={locale === "en" ? "Tools" : "Outils"}>
              {capability.tools.map((tool) => (
                <li key={tool} className="chip">
                  {tool}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
