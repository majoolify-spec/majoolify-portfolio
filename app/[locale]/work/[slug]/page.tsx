import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Lock } from "lucide-react";
import {
  getCaseStudyDetail,
  getVisibleCaseStudySlugs,
  getSiteSettings,
  resolveLocale,
} from "../../../../lib/content";
import { alternateLocale, localizeText, locales } from "../../../../lib/locale";
import {
  getCaseStudyLanguageAlternates,
  getCaseStudyPath,
  getCaseStudyUrl,
  getOgLocale,
  toAbsoluteUrl,
} from "../../../../lib/seo";
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "../../../../lib/ui-classes";
import { hostnameOf } from "../../../../lib/case-study-order";
import { shouldShowAdminDashboardLink } from "../../../../lib/admin-environment";
import { LocaleSwitch, PublicFooter } from "../../../../components/site-chrome";

export async function generateStaticParams() {
  const slugs = await getVisibleCaseStudySlugs();

  return locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resolvedLocale = resolveLocale(locale);
  const [detail, site] = await Promise.all([
    getCaseStudyDetail(slug, resolvedLocale),
    getSiteSettings(),
  ]);

  const canonicalUrl = getCaseStudyUrl(site.seo.siteUrl, resolvedLocale, slug);
  const preview = detail.meta.previewMedia[0];
  const previewImage = toAbsoluteUrl(site.seo.siteUrl, preview.src);

  return {
    title: detail.meta.title[resolvedLocale],
    description: detail.meta.summary[resolvedLocale],
    alternates: {
      canonical: canonicalUrl,
      languages: getCaseStudyLanguageAlternates(site.seo.siteUrl, slug),
    },
    openGraph: {
      type: "article",
      title: detail.meta.title[resolvedLocale],
      description: detail.meta.summary[resolvedLocale],
      url: canonicalUrl,
      locale: getOgLocale(resolvedLocale),
      alternateLocale: [getOgLocale(alternateLocale(resolvedLocale))],
      images: [
        {
          url: previewImage,
          alt: preview.alt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: detail.meta.title[resolvedLocale],
      description: detail.meta.summary[resolvedLocale],
      images: [previewImage],
    },
  };
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const resolvedLocale = resolveLocale(locale);
  const [{ meta, content }, site] = await Promise.all([
    getCaseStudyDetail(slug, resolvedLocale),
    getSiteSettings(),
  ]);

  const preview = meta.previewMedia[0];
  const en = resolvedLocale === "en";
  const isRedacted = meta.privacy === "redacted";
  const canonicalUrl = getCaseStudyUrl(site.seo.siteUrl, resolvedLocale, slug);
  const caseStudyJsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: meta.title[resolvedLocale],
    description: meta.summary[resolvedLocale],
    inLanguage: resolvedLocale,
    creator: {
      "@type": "Person",
      name: site.brand.founder,
    },
    publisher: {
      "@type": "Organization",
      name: site.brand.legalName,
      url: site.seo.siteUrl,
    },
    url: canonicalUrl,
    datePublished: `${meta.year}-01-01`,
    dateModified: `${meta.year}-12-31`,
    keywords: meta.stack.join(", "),
    image: meta.previewMedia.map((asset) => toAbsoluteUrl(site.seo.siteUrl, asset.src)),
  };

  return (
    <main className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(caseStudyJsonLd) }}
      />
      <header className="border-b border-black/5 bg-[rgba(243,241,236,0.86)] backdrop-blur-md">
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-4">
          <Link
            href={`/${resolvedLocale}`}
            className={BUTTON_SECONDARY}
          >
            <ArrowLeft className="h-4 w-4" />
            {resolvedLocale === "en" ? "Back to portfolio" : "Retour au portfolio"}
          </Link>
          <div className="flex items-center gap-3">
            <LocaleSwitch locale={resolvedLocale} href={getCaseStudyPath(alternateLocale(resolvedLocale), slug)} />
            {shouldShowAdminDashboardLink() ? (
              <Link href="/admin" className={BUTTON_SECONDARY}>
                Admin
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <div className="shell py-10 md:py-14">
        <section>
          <div className="flex items-center gap-3">
            {meta.icon ? (
              <Image src={meta.icon} alt="" width={44} height={44} className="rounded-[11px] border border-[var(--border)]" />
            ) : null}
            <p className="section-kicker">
              {localizeText(meta.clientLabel, resolvedLocale)} · {meta.year}
            </p>
          </div>
          <h1 className="display-title mt-6">{meta.title[resolvedLocale]}</h1>
          <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <p className="max-w-2xl text-pretty text-lg leading-8 text-[var(--muted)] md:text-xl md:leading-9">
              {meta.summary[resolvedLocale]}
            </p>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              {!isRedacted && meta.publicLinks.liveUrl ? (
                <a href={meta.publicLinks.liveUrl} target="_blank" rel="noopener noreferrer" className={BUTTON_PRIMARY}>
                  {en ? "Visit" : "Visiter"} {hostnameOf(meta.publicLinks.liveUrl)}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
              {!isRedacted && meta.publicLinks.demoUrl ? (
                <a href={meta.publicLinks.demoUrl} target="_blank" rel="noopener noreferrer" className={BUTTON_PRIMARY}>
                  {en ? "Live demo" : "Démo en ligne"}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
              {!isRedacted && meta.publicLinks.designUrl ? (
                <a href={meta.publicLinks.designUrl} target="_blank" rel="noopener noreferrer" className={BUTTON_SECONDARY}>
                  {en ? "Figma file" : "Fichier Figma"}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
              {!isRedacted && meta.publicLinks.repoUrl ? (
                <a href={meta.publicLinks.repoUrl} target="_blank" rel="noopener noreferrer" className={BUTTON_SECONDARY}>
                  {en ? "Repository" : "Dépôt"}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="product-media mt-10">
            <Image
              src={preview.src}
              alt={preview.alt}
              width={preview.width}
              height={preview.height}
              className="block h-auto w-full"
              sizes="(min-width: 1240px) 1240px, 100vw"
              priority
            />
          </div>
        </section>

        <section className="stat-band mt-10">
          {meta.outcomes.slice(0, 3).map((outcome) => (
            <div key={outcome.label.en}>
              <p className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">
                {outcome.label[resolvedLocale]}
              </p>
              <p className="mt-2 text-2xl font-bold tracking-[-0.03em]">
                {localizeText(outcome.value, resolvedLocale)}
              </p>
            </div>
          ))}
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">{en ? "Role" : "Rôle"}</p>
            <p className="mt-2 font-semibold leading-snug">{localizeText(meta.role, resolvedLocale)}</p>
          </div>
        </section>

        <div className="mt-6 flex flex-wrap gap-1.5">
          {meta.stack.map((item) => (
            <span key={item} className="chip">
              {item}
            </span>
          ))}
        </div>

        {isRedacted ? (
          <section className="glass-panel mt-8 rounded-[1.25rem] p-5">
            <div className="flex gap-3">
              <Lock className="mt-1 h-5 w-5 text-[var(--secondary)]" />
              <div>
                <p className="font-semibold">
                  {resolvedLocale === "en"
                    ? "Some client details are intentionally withheld."
                    : "Certains détails client sont volontairement masqués."}
                </p>
                <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                  {resolvedLocale === "en"
                    ? "The delivery approach, outcomes, and technical framing are real. Sensitive identity and operational details stay private."
                    : "L’approche, les résultats et le cadrage technique sont réels. Les éléments sensibles restent privés."}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="case-prose case-prose-shell mt-12">{content}</section>

        {meta.gallery.length > 0 ? (
          <section className="mt-14">
            <h2 className="section-title">
              {resolvedLocale === "en" ? "Selected visuals" : "Visuels sélectionnés"}
            </h2>
            <div className="mt-8 grid grid-cols-2 items-start gap-4 md:grid-cols-4">
              {meta.gallery.map((asset) => {
                const isPortrait = asset.height > asset.width;
                return (
                  <div
                    key={asset.src}
                    className={`product-media ${isPortrait ? "col-span-1" : "col-span-2"}`}
                  >
                    <Image
                      src={asset.src}
                      alt={asset.alt}
                      width={asset.width}
                      height={asset.height}
                      className="block h-auto w-full"
                      sizes={isPortrait ? "(min-width: 768px) 25vw, 50vw" : "(min-width: 768px) 50vw, 100vw"}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="ink-panel mt-20 rounded-[1.5rem] p-7 md:p-12">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="section-kicker on-ink-soft">{en ? "Your product next" : "Votre produit ensuite"}</p>
              <h2 className="section-title mt-5 max-w-2xl text-white">
                {en ? "Want something like this built?" : "Envie d’un produit comme celui-ci ?"}
              </h2>
            </div>
            <Link
              href={`/${resolvedLocale}#contact`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white hover:text-[var(--foreground)]"
            >
              {en ? "Start a project" : "Lancer un projet"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>

      <PublicFooter locale={resolvedLocale} site={site} />
    </main>
  );
}
