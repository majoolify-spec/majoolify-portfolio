import type { Metadata, Viewport } from "next";
import { localizeCopy, type Locale } from "./locale";
import { OG_IMAGE_SIZE, getOgImagePath } from "./og";
import type { CaseStudyMeta, SiteSettings } from "./schemas";
import { getCaseStudyUrl, getLocaleHomeUrl, getOgLocale, toAbsoluteUrl } from "./seo";

export const siteViewport: Viewport = {
  themeColor: "#f3f1ec",
  colorScheme: "light",
};

/** Defaults every public page inherits; pages override title, description, canonical and images. */
export function buildRootMetadata(site: SiteSettings, locale: Locale): Metadata {
  const ogImage = getOgImagePath(site, locale);

  return {
    metadataBase: new URL(site.seo.siteUrl),
    title: {
      default: site.seo.defaultTitle,
      template: `%s | ${site.brand.name}`,
    },
    description: site.seo.defaultDescription,
    keywords: site.seo.keywords,
    applicationName: site.brand.name,
    authors: [{ name: site.brand.founder, url: site.seo.siteUrl }],
    creator: site.brand.founder,
    publisher: site.brand.legalName,
    category: "technology",
    formatDetection: { telephone: false, email: false, address: false },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      siteName: site.brand.name,
      locale: getOgLocale(locale),
      title: site.seo.defaultTitle,
      description: site.seo.defaultDescription,
      images: [{ url: ogImage, ...OG_IMAGE_SIZE, alt: `${site.brand.name}: ${site.brand.taglines[locale]}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: site.seo.defaultTitle,
      description: site.seo.defaultDescription,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
  };
}

/** Open Graph and Twitter image entries for one page. */
export function ogImageEntries(site: SiteSettings, locale: Locale, alt: string, slug?: string) {
  const url = getOgImagePath(site, locale, slug);
  return {
    openGraph: [{ url, ...OG_IMAGE_SIZE, alt }],
    twitter: [url],
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so content can't close the tag. */
export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const ids = (siteUrl: string) => ({
  organization: `${siteUrl}/#organization`,
  person: `${siteUrl}/#founder`,
  website: `${siteUrl}/#website`,
});

/** Organization, founder and website, linked by @id so search engines treat them as one entity. */
export function buildSiteJsonLd(site: SiteSettings, locale: Locale, shipped: CaseStudyMeta[]) {
  const id = ids(site.seo.siteUrl);
  const profiles = site.socials.filter((social) => social.href.startsWith("http")).map((social) => social.href);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService",
        "@id": id.organization,
        name: site.brand.name,
        legalName: site.brand.legalName,
        url: site.seo.siteUrl,
        logo: toAbsoluteUrl(site.seo.siteUrl, "/icons/icon-512.png"),
        image: toAbsoluteUrl(site.seo.siteUrl, getOgImagePath(site, locale)),
        description: localizeCopy(site.brand.overview, locale),
        slogan: localizeCopy(site.brand.taglines, locale),
        founder: { "@id": id.person },
        email: site.contact.email,
        areaServed: "Worldwide",
        availableLanguage: ["en", "fr"],
        address: {
          "@type": "PostalAddress",
          addressLocality: "Tunis",
          addressCountry: "TN",
        },
        knowsAbout: site.services.map((service) => service.name),
        sameAs: profiles,
        makesOffer: site.services.map((service) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: service.name,
            description: localizeCopy(service.summary, locale),
          },
        })),
      },
      {
        "@type": "Person",
        "@id": id.person,
        name: site.brand.founder,
        jobTitle: locale === "en" ? "Product designer and software engineer" : "Designer produit et ingénieur logiciel",
        worksFor: { "@id": id.organization },
        url: site.seo.siteUrl,
        sameAs: profiles,
        homeLocation: { "@type": "Place", name: site.brand.location },
      },
      {
        "@type": "WebSite",
        "@id": id.website,
        url: site.seo.siteUrl,
        name: site.brand.name,
        inLanguage: ["en", "fr"],
        publisher: { "@id": id.organization },
      },
      {
        "@type": "ItemList",
        name: locale === "en" ? "Shipped products" : "Produits lancés",
        itemListElement: shipped.map((study, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: getCaseStudyUrl(site.seo.siteUrl, locale, study.slug),
          name: localizeCopy(study.title, locale),
        })),
      },
    ],
  };
}

/** Case study as a CreativeWork; shipped products also describe the app itself. */
export function buildCaseStudyJsonLd(site: SiteSettings, locale: Locale, meta: CaseStudyMeta) {
  const id = ids(site.seo.siteUrl);
  const url = getCaseStudyUrl(site.seo.siteUrl, locale, meta.slug);
  const title = localizeCopy(meta.title, locale);
  const liveUrl = meta.privacy === "public" ? meta.publicLinks.liveUrl : undefined;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        "@id": `${url}#case-study`,
        name: title,
        headline: title,
        description: localizeCopy(meta.summary, locale),
        url,
        inLanguage: locale,
        dateCreated: String(meta.year),
        keywords: meta.stack.join(", "),
        image: toAbsoluteUrl(site.seo.siteUrl, getOgImagePath(site, locale, meta.slug)),
        creator: { "@id": id.person },
        publisher: { "@id": id.organization },
        isPartOf: { "@id": id.website },
        ...(liveUrl
          ? {
              about: {
                "@type": "SoftwareApplication",
                name: title,
                url: liveUrl,
                applicationCategory: "WebApplication",
                operatingSystem: "Web",
                description: localizeCopy(meta.summary, locale),
                author: { "@id": id.organization },
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: site.brand.name,
            item: getLocaleHomeUrl(site.seo.siteUrl, locale),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: locale === "en" ? "Work" : "Réalisations",
            item: toAbsoluteUrl(site.seo.siteUrl, `/${locale}/work`),
          },
          { "@type": "ListItem", position: 3, name: title, item: url },
        ],
      },
    ],
  };
}
