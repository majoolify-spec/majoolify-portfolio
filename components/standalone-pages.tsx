import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2, Mail, MapPin, ShieldCheck } from "lucide-react";
import { ContactForm } from "./contact-form";
import { CapabilityGrid, ProfileCard, ProfileFacts } from "./profile-sections";
import { AnalyticsConsentControls } from "./site-analytics";
import { PublicFooter, PublicHeader } from "./site-chrome";
import { WorkShowcase } from "./work-showcase";
import { hostnameOf, liveHref, splitCaseStudies } from "../lib/case-study-order";
import { fill, localizeCopy, localizeText, type Locale } from "../lib/locale";
import { ui } from "../lib/ui-copy";
import type { CaseStudyMeta, HomeContent, SiteSettings } from "../lib/schemas";
import { buildProfileJsonLd, serializeJsonLd } from "../lib/site-metadata";
import { BUTTON_SECONDARY, PANEL_STANDARD } from "../lib/ui-classes";

type SharedPageProps = {
  locale: Locale;
  site: SiteSettings;
  home: HomeContent;
};

type WorkIndexPageProps = SharedPageProps & {
  caseStudies: CaseStudyMeta[];
};

function PageShell({
  locale,
  home,
  site,
  segment,
  children,
}: SharedPageProps & {
  segment: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen">
      <PublicHeader locale={locale} home={home} localePath={`/${segment}`} />
      {children}
      <PublicFooter locale={locale} site={site} />
    </main>
  );
}

function PageHero({
  eyebrow,
  title,
  intro,
  aside,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  aside?: React.ReactNode;
}) {
  return (
    <section className="shell py-12 md:py-20">
      <div className="grid gap-8 lg:grid-cols-[1fr_0.42fr] lg:items-end">
        <div>
          <p className="section-kicker">{eyebrow}</p>
          <h1 className="display-title mt-6 max-w-5xl">
            {title}
          </h1>
          <p className="mt-7 max-w-3xl text-pretty text-lg leading-8 text-[var(--muted)] md:text-xl md:leading-9">
            {intro}
          </p>
        </div>
        {aside ? <div className={PANEL_STANDARD}>{aside}</div> : null}
      </div>
    </section>
  );
}

export function WorkIndexPage({ locale, site, home, caseStudies }: WorkIndexPageProps) {
  const copy = ui(locale).work;
  const serviceNames = Object.fromEntries(
    site.services.map((service) => [service.name.en, localizeCopy(service.name, locale)]),
  );
  return (
    <PageShell locale={locale} site={site} home={home} segment="work">
      <PageHero
        eyebrow={home.work.eyebrow}
        title={home.work.title}
        intro={home.work.intro}
        aside={
          <>
            <p className="section-kicker">{copy.portfolio}</p>
            <p className="stat-value mt-3">{caseStudies.length}</p>
            <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
              {copy.portfolioNote}
            </p>
          </>
        }
      />
      <section className="shell pb-16">
        <WorkShowcase locale={locale} caseStudies={caseStudies} copy={copy} serviceNames={serviceNames} />
      </section>
    </PageShell>
  );
}

export function ServicesPage({ locale, site, home }: SharedPageProps) {
  const copy = ui(locale).services;
  return (
    <PageShell locale={locale} site={site} home={home} segment="services">
      <PageHero
        eyebrow={home.services.eyebrow}
        title={home.services.title}
        intro={home.services.intro}
        aside={
          <>
            <p className="section-kicker">{copy.bestFit}</p>
            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              {copy.bestFitBody}
            </p>
          </>
        }
      />
      <section className="shell grid gap-4 pb-16 md:grid-cols-2">
        {site.services.map((service) => (
          <article key={service.slug} className="service-card">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-bold tracking-[-0.025em]">{localizeCopy(service.name, locale)}</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              {localizeCopy(service.summary, locale)}
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-7">
              {service.bullets.map((bullet) => (
                <li key={bullet.en} className="flex gap-3">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--accent-strong)]" />
                  <span>{localizeCopy(bullet, locale)}</span>
                </li>
              ))}
            </ul>
            <Link href={`/${locale}/contact`} className={`${BUTTON_SECONDARY} mt-8 w-fit`}>
              {copy.discuss}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        ))}
      </section>
    </PageShell>
  );
}

export function ContactPage({ locale, site, home }: SharedPageProps) {
  const copy = ui(locale);
  return (
    <PageShell locale={locale} site={site} home={home} segment="contact">
      <PageHero
        eyebrow={home.contact.eyebrow}
        title={home.contact.title}
        intro={home.contact.intro}
        aside={
          <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
            <p className="flex gap-3">
              <Mail className="mt-1 h-4 w-4 shrink-0 text-[var(--accent-strong)]" />
              <span>{site.contact.email}</span>
            </p>
            <p className="flex gap-3">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-[var(--secondary)]" />
              <span>{copy.chrome.location}</span>
            </p>
            <p>{localizeCopy(site.contact.responseTime, locale)}</p>
          </div>
        }
      />
      <section className="shell grid gap-6 pb-16 lg:grid-cols-[0.7fr_1.3fr]">
        <div className={PANEL_STANDARD}>
          <p className="section-kicker">{copy.contactPage.whatToSend}</p>
          <ul className="mt-5 space-y-3 text-sm leading-7 text-[var(--muted)]">
            {copy.contactPage.sendItems.map((item) => (
              <li key={item} className="flex gap-3">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--accent-strong)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm leading-7 text-[var(--muted)]">
            {localizeCopy(site.contact.availabilityNote, locale)}
          </p>
        </div>
        <ContactForm
          locale={locale}
          labels={copy.contactForm}
          submitLabel={home.contact.submitLabel}
          successMessage={home.contact.formSuccess}
        />
      </section>
    </PageShell>
  );
}

export function AboutPage({ locale, site, home, caseStudies }: WorkIndexPageProps) {
  const copy = ui(locale).about;
  const { shipped } = splitCaseStudies(caseStudies);
  const profileJsonLd = buildProfileJsonLd(site, locale);

  return (
    <PageShell locale={locale} site={site} home={home} segment="about">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(profileJsonLd) }} />

      <section className="shell py-12 md:py-20">
        <div className="profile-grid">
          <div className="lg:order-2">
            <p className="section-kicker">{home.story.eyebrow}</p>
            <h1 className="display-title mt-6">
              {site.brand.founder}
              <span className="mt-4 block text-[clamp(1.4rem,2.6vw,2.1rem)] leading-tight tracking-[-0.03em] text-[var(--accent-strong)]">
                {localizeCopy(site.profile.role, locale)}
              </span>
            </h1>
            <p className="mt-7 max-w-2xl text-pretty text-lg leading-8 text-[var(--muted)] md:text-xl md:leading-9">
              {localizeCopy(site.profile.intro, locale)}
            </p>
          </div>
          <div className="lg:order-1">
            <ProfileCard site={site} locale={locale} />
          </div>
        </div>
      </section>

      <section className="shell grid gap-10 pb-8 lg:grid-cols-[1.05fr_0.95fr]">
        <article>
          <h2 className="section-title text-[clamp(2rem,3.4vw,2.9rem)]">{home.story.title}</h2>
          <div className="mt-6 space-y-5 text-pretty text-base leading-8 text-[var(--muted)]">
            {home.story.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </article>
        <div className="lg:pt-3">
          <ProfileFacts site={site} locale={locale} />
        </div>
      </section>

      <section id="skills" aria-labelledby="skills-title" className="shell scroll-mt-28 py-16">
        <p className="section-kicker">{copy.skills}</p>
        <h2 id="skills-title" className="section-title mt-5">
          {copy.skillsTitle}
        </h2>
        <div className="mt-10">
          <CapabilityGrid capabilities={site.profile.capabilities} locale={locale} />
        </div>
      </section>

      {shipped.length > 0 ? (
        <section aria-labelledby="track-record-title" className="shell py-12">
          <p className="section-kicker">{copy.trackRecord}</p>
          <h2 id="track-record-title" className="section-title mt-5">
            {copy.trackRecordTitle}
          </h2>
          <ol className="mt-10 border-t border-[var(--foreground)]">
            {shipped.map((study) => (
              <li
                key={study.slug}
                className="grid gap-3 border-b border-[var(--border)] py-6 md:grid-cols-[6rem_1fr_auto] md:items-center md:gap-8"
              >
                <p className="text-sm font-semibold tracking-[0.12em] text-[var(--accent-strong)]">{study.year}</p>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold tracking-[-0.02em]">
                    <Link href={`/${locale}/work/${study.slug}`} className="inline-flex min-h-11 min-w-11 items-center hover:text-[var(--accent-strong)]">
                      {localizeCopy(study.title, locale)}
                    </Link>
                  </h3>
                  <p className="mt-1 text-pretty text-sm leading-6 text-[var(--muted)]">
                    {localizeText(study.role, locale)}
                  </p>
                </div>
                {study.publicLinks.liveUrl ? (
                  <a
                    href={liveHref(study.publicLinks.liveUrl, locale)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${BUTTON_SECONDARY} w-fit`}
                  >
                    {hostnameOf(study.publicLinks.liveUrl)}
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="shell grid gap-4 py-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="section-kicker">{home.expertise.eyebrow}</p>
          <h2 className="section-title mt-5 text-[clamp(2rem,3.4vw,2.9rem)]">{home.expertise.title}</h2>
          <p className="mt-4 text-pretty leading-7 text-[var(--muted)]">{home.expertise.intro}</p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {[...home.expertise.points, ...home.credibility.items.slice(1)].map((item) => (
            <li key={item} className={PANEL_STANDARD}>
              <ShieldCheck className="h-5 w-5 text-[var(--accent-strong)]" aria-hidden />
              <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{item}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="shell pt-12">
        <div className="ink-panel flex flex-col gap-6 rounded-[1.5rem] p-7 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <p className="section-kicker on-ink-soft">{home.contact.eyebrow}</p>
            <h2 className="section-title mt-5 max-w-2xl text-white">{home.contact.title}</h2>
          </div>
          <Link
            href={`/${locale}/contact`}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-white hover:text-[#141414]"
          >
            {home.hero.primaryCtaLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </PageShell>
  );
}

export function PrivacyPage({ locale, site, home }: SharedPageProps) {
  const copy = ui(locale).privacy;

  return (
    <PageShell locale={locale} site={site} home={home} segment="privacy">
      <PageHero eyebrow={copy.eyebrow} title={copy.title} intro={copy.intro} />
      <section className="shell grid gap-4 pb-16 md:grid-cols-2">
        {copy.sections.map((section) => (
          <article key={section.title} className={PANEL_STANDARD}>
            <h2 className="text-2xl font-semibold">{section.title}</h2>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              {fill(section.body, { email: site.contact.email })}
            </p>
          </article>
        ))}
        <article id="analytics" className={`${PANEL_STANDARD} scroll-mt-28 md:col-span-2`}>
          <h2 className="text-2xl font-semibold">{copy.analyticsTitle}</h2>
          <div className="mt-4 max-w-3xl space-y-3 text-sm leading-7 text-[var(--muted)]">
            {copy.analyticsBody.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-6">
            <AnalyticsConsentControls copy={ui(locale).analytics} />
          </div>
        </article>
      </section>
    </PageShell>
  );
}
