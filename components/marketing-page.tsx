import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { InteractiveLayer } from "./interactive-layer";
import { CapabilityGrid, ProfileCard, ProfileFacts } from "./profile-sections";
import { PublicFooter, PublicHeader } from "./site-chrome";
import { WorkShowcase } from "./work-showcase";
import { fill, localizeCopy, localizeText, type Locale } from "../lib/locale";
import { ui } from "../lib/ui-copy";
import type { CaseStudyMeta, HomeContent, SiteSettings } from "../lib/schemas";
import { buildSiteJsonLd, serializeJsonLd } from "../lib/site-metadata";
import { hostnameOf, liveHref, splitCaseStudies } from "../lib/case-study-order";
import { BUTTON_ACCENT, BUTTON_PRIMARY, BUTTON_SECONDARY, PANEL_SPACIOUS } from "../lib/ui-classes";

const ContactForm = dynamic(
  () => import("./contact-form").then((module) => module.ContactForm),
  {
    loading: () => <div className={`${PANEL_SPACIOUS} h-[520px]`} aria-hidden />,
  },
);

type MarketingPageProps = {
  locale: Locale;
  site: SiteSettings;
  home: HomeContent;
  caseStudies: CaseStudyMeta[];
};

export function MarketingPage({ locale, site, home, caseStudies }: MarketingPageProps) {
  const { shipped, other } = splitCaseStudies(caseStudies);
  const copy = ui(locale);

  const siteJsonLd = buildSiteJsonLd(site, locale, shipped);

  // Put the final word of the headline in the accent colour.
  const titleWords = home.hero.title.trim().split(" ");
  const titleLead = titleWords.slice(0, -1).join(" ");
  const titleLast = titleWords.at(-1) ?? "";

  return (
    <main className="min-h-screen">
      <a href="#main-content" className="skip-link">
        {copy.home.skipToContent}
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteJsonLd) }}
      />
      <InteractiveLayer />
      <PublicHeader locale={locale} home={home} />

      <div id="main-content" className="shell relative">
        {/* ---------- Hero ---------- */}
        <section className="hero-grid pb-12 pt-10 md:pb-16 md:pt-16">
          <div className="fade-up">
            <span className="eyebrow-badge">
              <span className="live-dot" aria-hidden />
              {home.hero.eyebrow}
            </span>
            <h1 className="display-title mt-7">
              {titleLead} <span className="mark">{titleLast}</span>
            </h1>
            <p className="mt-7 max-w-xl text-pretty text-lg leading-8 text-[var(--muted)] md:text-xl md:leading-9">
              {home.hero.intro}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="#contact" className={`btn-magnetic ${BUTTON_PRIMARY}`}>
                {home.hero.primaryCtaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="#work" className={`btn-magnetic ${BUTTON_SECONDARY}`}>
                {home.hero.secondaryCtaLabel}
              </Link>
            </div>
            {shipped.length > 0 ? (
              <ul className="mt-10 flex flex-wrap gap-2" aria-label={copy.home.liveProducts}>
                {shipped.map((study) => (
                  <li key={study.slug}>
                    <a
                      href={liveHref(study.publicLinks.liveUrl!, locale)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chip min-h-11 gap-2 px-3 text-sm transition hover:border-[var(--border-strong)]"
                    >
                      {study.icon ? (
                        <Image src={study.icon} alt="" width={20} height={20} className="rounded-[5px]" />
                      ) : null}
                      <span className="font-semibold">{localizeCopy(study.title, locale)}</span>
                      <span className="text-[var(--muted)]">{hostnameOf(study.publicLinks.liveUrl!)}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {shipped.length >= 3 ? (
            <div className="fade-up fade-up--delay hidden sm:block">
              <div className="hero-collage">
                {shipped.slice(0, 3).map((study, index) => {
                  const preview = study.previewMedia[0];
                  return (
                    <Link
                      key={study.slug}
                      href={`/${locale}/work/${study.slug}`}
                      className={`hero-shot hero-shot--${index + 1}`}
                    >
                      <Image
                        src={preview.src}
                        alt={preview.alt}
                        width={preview.width}
                        height={preview.height}
                        sizes="(min-width: 1024px) 34vw, 70vw"
                        className="block h-auto w-full"
                        priority={index === 0}
                      />
                      <span className="hero-shot-label">
                        <span className="live-dot" aria-hidden />
                        {localizeCopy(study.title, locale)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* ---------- Stats ---------- */}
        {home.hero.stats.length > 0 ? (
          <section aria-label={copy.home.inNumbers} className="stat-band">
            {home.hero.stats.map((stat) => (
              <div key={stat.label}>
                <p className="stat-value">{stat.value}</p>
                <p className="mt-2 max-w-[22ch] text-sm leading-6 text-[var(--muted)]">{stat.label}</p>
              </div>
            ))}
          </section>
        ) : null}

        {/* ---------- About me ---------- */}
        <section id="about-me" aria-labelledby="about-me-title" className="scroll-mt-28 pt-24">
          <div className="profile-grid">
            <ProfileCard site={site} locale={locale} showAboutLink />
            <div>
              <p className="section-kicker">{copy.home.aboutMe}</p>
              <h2 id="about-me-title" className="section-title mt-5">
                {localizeCopy(site.profile.headline, locale)}
              </h2>
              <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-[var(--muted)]">
                {localizeCopy(site.profile.intro, locale)}
              </p>
              <div className="mt-8">
                <ProfileFacts site={site} locale={locale} />
              </div>
            </div>
          </div>

          <div id="skills" className="scroll-mt-28 pt-14">
            <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <h3 className="text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold leading-tight tracking-[-0.03em]">
                {copy.home.skillsTitle}
              </h3>
              <p className="max-w-xl text-pretty leading-7 text-[var(--muted)]">
                {copy.home.skillsIntro}
              </p>
            </div>
            <div className="mt-8">
              <CapabilityGrid capabilities={site.profile.capabilities} locale={locale} headingLevel="h3" />
            </div>
          </div>
        </section>

        {/* ---------- Shipped products ---------- */}
        <section id="work" className="scroll-mt-28 pt-24">
          <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
            <div>
              <p className="section-kicker">{home.work.eyebrow}</p>
              <h2 className="section-title mt-5">{home.work.title}</h2>
            </div>
            <p className="max-w-xl text-pretty leading-7 text-[var(--muted)]">{home.work.intro}</p>
          </div>

          <div className="mt-10">
            {shipped.map((study, index) => (
              <ShippedProduct key={study.slug} study={study} index={index} locale={locale} />
            ))}
          </div>
        </section>

        {/* ---------- Why ---------- */}
        <section className="py-20">
          <div className="ink-panel rounded-[1.5rem] p-7 md:p-12">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="section-kicker on-ink-soft">{home.credibility.eyebrow}</p>
                <h2 className="section-title mt-5 text-white">{home.credibility.title}</h2>
              </div>
              <ul className="grid gap-5">
                {home.credibility.items.map((item) => (
                  <li key={item} className="flex gap-4 border-t border-white/12 pt-5">
                    <Check className="mt-1 h-5 w-5 shrink-0 text-[var(--accent)]" />
                    <p className="on-ink-muted text-pretty leading-7">{item}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- Services ---------- */}
        <section id="services" className="scroll-mt-28 py-12">
          <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
            <div>
              <p className="section-kicker">{home.services.eyebrow}</p>
              <h2 className="section-title mt-5">{home.services.title}</h2>
            </div>
            <p className="max-w-xl text-pretty leading-7 text-[var(--muted)]">{home.services.intro}</p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {site.services.map((service, index) => (
              <article key={service.slug} className="service-card">
                <p className="service-number">0{index + 1}</p>
                <h3 className="mt-4 text-2xl font-bold tracking-[-0.025em]">{localizeCopy(service.name, locale)}</h3>
                <p className="mt-3 text-pretty leading-7 text-[var(--muted)]">
                  {localizeCopy(service.summary, locale)}
                </p>
                <ul className="highlight-list mt-6 space-y-2.5 text-[0.95rem] leading-7">
                  {service.bullets.map((bullet) => (
                    <li key={bullet.en}>{localizeCopy(bullet, locale)}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- Process ---------- */}
        <section id="process" className="scroll-mt-28 py-20">
          <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
            <div>
              <p className="section-kicker">{home.process.eyebrow}</p>
              <h2 className="section-title mt-5">{home.process.title}</h2>
            </div>
            <p className="max-w-xl text-pretty leading-7 text-[var(--muted)]">{home.process.intro}</p>
          </div>
          <ol className="process-track mt-12">
            {home.process.steps.map((step) => (
              <li key={step.title} className="process-step">
                <h3 className="mt-3 text-xl font-bold tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-3 text-pretty text-[0.95rem] leading-7 text-[var(--muted)]">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- How I work ---------- */}
        <section className="py-8">
          <article className="glass-panel grid gap-8 rounded-[1.5rem] p-7 md:p-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="section-kicker">{home.expertise.eyebrow}</p>
              <h2 className="section-title mt-5 text-[clamp(2rem,3.4vw,2.9rem)]">{home.expertise.title}</h2>
              <p className="mt-4 text-pretty leading-7 text-[var(--muted)]">{home.expertise.intro}</p>
            </div>
            <ul className="highlight-list grid gap-4 leading-7 md:grid-cols-2">
              {home.expertise.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </article>
        </section>

        {/* ---------- Other work ---------- */}
        {other.length > 0 ? (
          <section id="other-work" className="scroll-mt-28 py-20">
            <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <p className="section-kicker">{home.otherWork.eyebrow}</p>
                <h2 className="section-title mt-5">{home.otherWork.title}</h2>
              </div>
              <p className="max-w-xl text-pretty leading-7 text-[var(--muted)]">{home.otherWork.intro}</p>
            </div>
            <WorkShowcase locale={locale} caseStudies={other} copy={copy.work} showFilters={false} />
          </section>
        ) : null}

        {/* ---------- Contact ---------- */}
        <section id="contact" className="scroll-mt-28 border-t border-[var(--foreground)] pb-6 pt-16">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <p className="section-kicker">{home.contact.eyebrow}</p>
              <h2 className="section-title mt-5">{home.contact.title}</h2>
              <p className="mt-5 max-w-xl text-pretty leading-7 text-[var(--muted)]">{home.contact.intro}</p>
              <dl className="mt-8 grid gap-4 text-sm">
                <div>
                  <dt className="text-[var(--muted)]">{ui(locale).contactForm.emailShort}</dt>
                  <dd className="mt-1 text-lg font-semibold">
                    <a href={`mailto:${site.contact.email}`} className="inline-flex min-h-11 items-center hover:text-[var(--accent-strong)]">
                      {site.contact.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--muted)]">WhatsApp</dt>
                  <dd className="mt-1 text-lg font-semibold">
                    <a
                      href={`https://wa.me/${site.contact.whatsapp.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center hover:text-[var(--accent-strong)]"
                    >
                      {site.contact.whatsapp}
                    </a>
                  </dd>
                </div>
              </dl>
              <div className="mt-8 space-y-2 text-sm leading-6 text-[var(--muted)]">
                <p>{localizeCopy(site.contact.responseTime, locale)}</p>
                <p>{localizeCopy(site.contact.availabilityNote, locale)}</p>
              </div>
            </div>
            <ContactForm
              locale={locale}
              labels={copy.contactForm}
              submitLabel={home.contact.submitLabel}
              successMessage={home.contact.formSuccess}
            />
          </div>
        </section>
      </div>

      <PublicFooter locale={locale} site={site} />
    </main>
  );
}

function ShippedProduct({
  study,
  index,
  locale,
}: {
  study: CaseStudyMeta;
  index: number;
  locale: Locale;
}) {
  const preview = study.previewMedia[0];
  const liveUrl = study.publicLinks.liveUrl!;
  const caseStudyHref = `/${locale}/work/${study.slug}`;
  const title = localizeCopy(study.title, locale);
  const copy = ui(locale).home;

  return (
    <article className={`product-row ${index % 2 === 1 ? "product-row--flip" : ""}`}>
      <Link href={caseStudyHref} className="product-media" aria-label={title}>
        <Image
          src={preview.src}
          alt={preview.alt}
          width={preview.width}
          height={preview.height}
          sizes="(min-width: 1024px) 58vw, 100vw"
          className="block h-auto w-full"
        />
      </Link>

      <div>
        <div className="flex items-center gap-3">
          {study.icon ? (
            <Image src={study.icon} alt="" width={40} height={40} className="rounded-[10px] border border-[var(--border)]" />
          ) : null}
          <div>
            <p className="product-index">0{index + 1}</p>
            <p className="text-sm text-[var(--muted)]">{localizeText(study.clientLabel, locale)}</p>
          </div>
        </div>
        <h3 className="mt-5 text-[clamp(2rem,3.6vw,3rem)] font-bold leading-none tracking-[-0.04em]">{title}</h3>
        <p className="mt-4 text-pretty text-lg leading-8 text-[var(--muted)]">
          {localizeCopy(study.summary, locale)}
        </p>

        {study.highlights.length > 0 ? (
          <ul className="highlight-list mt-6 space-y-2 text-[0.95rem] leading-7">
            {study.highlights.slice(0, 3).map((item) => (
              <li key={item.en}>{localizeCopy(item, locale)}</li>
            ))}
          </ul>
        ) : null}

        <dl className="product-facts mt-7">
          {study.outcomes.slice(0, 3).map((outcome) => (
            <div key={outcome.label.en}>
              <dt className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">
                {localizeCopy(outcome.label, locale)}
              </dt>
              <dd className="mt-1.5 font-semibold leading-snug">{localizeText(outcome.value, locale)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap gap-1.5">
          {study.stack.map((entry) => localizeText(entry, locale)).map((item) => (
            <span key={item} className="chip">
              {item}
            </span>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <a href={liveHref(liveUrl, locale)} target="_blank" rel="noopener noreferrer" className={`btn-magnetic ${BUTTON_PRIMARY}`}>
            {fill(copy.visit, { host: hostnameOf(liveUrl) })}
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <Link href={caseStudyHref} className={`btn-magnetic ${BUTTON_ACCENT}`}>
            {copy.readCaseStudy}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
