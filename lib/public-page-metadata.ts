import type { Metadata } from "next";
import { defaultLocale, type Locale } from "./locale";
import type { SiteSettings } from "./schemas";
import { getLocalizedPageLanguageAlternates, getLocalizedPageUrl, getOgLocale } from "./seo";
import { ogImageEntries } from "./site-metadata";
import { ui } from "./ui-copy";

export const publicPageSegments = ["work", "services", "contact", "about", "privacy"] as const;

export type PublicPageSegment = (typeof publicPageSegments)[number];

// Sitemap priority of the English page; translations sit just below it.
const priorities: Record<PublicPageSegment, number> = {
  work: 0.9,
  services: 0.85,
  contact: 0.8,
  about: 0.75,
  privacy: 0.3,
};

export function getPublicPageCopy(segment: PublicPageSegment, locale: Locale) {
  const meta = ui(locale).meta;
  const copy = {
    work: { title: meta.workTitle, description: meta.workDescription },
    services: { title: meta.servicesTitle, description: meta.servicesDescription },
    contact: { title: meta.contactTitle, description: meta.contactDescription },
    about: { title: meta.aboutTitle, description: meta.aboutDescription },
    privacy: { title: meta.privacyTitle, description: meta.privacyDescription },
  }[segment];
  const base = priorities[segment];
  const priority = locale === defaultLocale || segment === "privacy" ? base : Math.round((base - 0.05) * 100) / 100;
  return { ...copy, priority };
}

export function buildPublicPageMetadata(
  site: SiteSettings,
  locale: Locale,
  segment: PublicPageSegment,
): Metadata {
  const copy = getPublicPageCopy(segment, locale);
  const canonicalUrl = getLocalizedPageUrl(site.seo.siteUrl, locale, segment);
  const images = ogImageEntries(site, locale, `${site.brand.name}: ${copy.title}`);

  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: canonicalUrl,
      languages: getLocalizedPageLanguageAlternates(site.seo.siteUrl, segment),
    },
    openGraph: {
      type: "website",
      title: `${copy.title} | ${site.brand.name}`,
      description: copy.description,
      url: canonicalUrl,
      locale: getOgLocale(locale),
      images: images.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: `${copy.title} | ${site.brand.name}`,
      description: copy.description,
      images: images.twitter,
    },
  };
}
