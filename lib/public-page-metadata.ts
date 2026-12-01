import type { Metadata } from "next";
import type { Locale } from "./locale";
import type { SiteSettings } from "./schemas";
import { getLocalizedPageLanguageAlternates, getLocalizedPageUrl, getOgLocale } from "./seo";
import { ogImageEntries } from "./site-metadata";

export const publicPageSegments = ["work", "services", "contact", "about", "privacy"] as const;

export type PublicPageSegment = (typeof publicPageSegments)[number];

const pageCopy: Record<
  PublicPageSegment,
  Record<Locale, { title: string; description: string; priority: number }>
> = {
  work: {
    en: {
      title: "Work",
      description:
        "Case studies by Majoolify: Wishfora, PromptVar and ViewportKit, three products designed, built and launched in 2026, plus concepts and prototypes.",
      priority: 0.9,
    },
    fr: {
      title: "Réalisations",
      description:
        "Études de cas Majoolify : Wishfora, PromptVar et ViewportKit, trois produits conçus, développés et lancés en 2026, ainsi que des concepts et prototypes.",
      priority: 0.85,
    },
  },
  services: {
    en: {
      title: "Services",
      description:
        "Hire Majoolify to design and build web apps, Chrome extensions, Expo mobile apps and AI features, from the Figma file to launch.",
      priority: 0.85,
    },
    fr: {
      title: "Services",
      description:
        "Confiez à Majoolify la conception et le développement d’applications web, d’extensions Chrome, d’apps mobiles Expo et de fonctions IA, de Figma au lancement.",
      priority: 0.8,
    },
  },
  contact: {
    en: {
      title: "Contact",
      description:
        "Send Majoolify a short project brief for a web app, Chrome extension or mobile app. Ahmed Majoul replies within 24 hours.",
      priority: 0.8,
    },
    fr: {
      title: "Contact",
      description:
        "Envoyez à Majoolify un brief court pour une application web, une extension Chrome ou une app mobile. Ahmed Majoul répond sous 24 heures.",
      priority: 0.75,
    },
  },
  about: {
    en: {
      title: "About Ahmed Majoul",
      description:
        "Ahmed Majoul is a product designer and full-stack engineer in Tunis: Figma, Next.js, Supabase, Chrome extensions, Expo apps, AI features and SEO.",
      priority: 0.75,
    },
    fr: {
      title: "À propos d’Ahmed Majoul",
      description:
        "Ahmed Majoul est designer produit et ingénieur full-stack à Tunis : Figma, Next.js, Supabase, extensions Chrome, apps Expo, IA et SEO.",
      priority: 0.7,
    },
  },
  privacy: {
    en: {
      title: "Privacy",
      description: "How Majoolify handles contact-form information and optional, consent-based analytics.",
      priority: 0.3,
    },
    fr: {
      title: "Confidentialité",
      description: "Comment Majoolify traite les informations du formulaire de contact et la mesure d’audience facultative.",
      priority: 0.3,
    },
  },
};

export function getPublicPageCopy(segment: PublicPageSegment, locale: Locale) {
  return pageCopy[segment][locale];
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
