import type { Metadata, Viewport } from "next";
import { localizeCopy, localizeText, locales, type Locale } from "./locale";
import { ui } from "./ui-copy";
import { OG_IMAGE_SIZE, getOgImagePath } from "./og";
import type { CaseStudyMeta, SiteSettings } from "./schemas";
import { getCaseStudyUrl, getLocaleHomeUrl, getOgLocale, toAbsoluteUrl } from "./seo";
import { THEME_COLORS } from "./theme";

/** The admin stays light. */
export const siteViewport: Viewport = {
  themeColor: THEME_COLORS.light,
  colorScheme: "light",
};

/** The public site follows the visitor's theme; browser chrome follows the system scheme. */
export const publicSiteViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  colorScheme: "light dark",
};

/** Search Console ownership token (the content of Google's verification meta tag), set per deployment. */
function searchConsoleVerification(): Metadata["verification"] {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  return google ? { google } : undefined;
}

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
      images: [{ url: ogImage, ...OG_IMAGE_SIZE, alt: `${site.brand.name}: ${localizeCopy(site.brand.taglines, locale)}` }],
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
    verification: searchConsoleVerification(),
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

/** Profile links, minus the LinkedIn address type that belongs to the other entity (company page or person). */
function socialProfiles(site: SiteSettings, owner: "person" | "organization") {
  const other = owner === "person" ? "linkedin.com/company/" : "linkedin.com/in/";
  return site.socials
    .map((social) => social.href)
    .filter((href) => href.startsWith("http") && !href.includes(other));
}

/** Ahmed as a schema.org Person: role, skills and languages come from site.json's profile. */
function buildPersonNode(site: SiteSettings, locale: Locale) {
  const id = ids(site.seo.siteUrl);
  const { profile } = site;

  return {
    "@type": "Person",
    "@id": id.person,
    name: site.brand.founder,
    jobTitle: localizeCopy(profile.role, locale),
    description: localizeCopy(profile.intro, locale),
    worksFor: { "@id": id.organization },
    url: toAbsoluteUrl(site.seo.siteUrl, `/${locale}/about`),
    email: `mailto:${site.contact.email}`,
    ...(profile.portrait ? { image: toAbsoluteUrl(site.seo.siteUrl, profile.portrait.src) } : {}),
    sameAs: socialProfiles(site, "person"),
    homeLocation: { "@type": "Place", name: site.brand.location },
    knowsLanguage: profile.languages.map((language) => language.en),
    knowsAbout: [
      ...profile.capabilities.map((capability) => localizeCopy(capability.title, locale)),
      ...new Set(profile.capabilities.flatMap((capability) => capability.tools.map((tool) => localizeText(tool, locale)))),
    ],
  };
}

/** The about page as a ProfilePage whose main entity is Ahmed. */
export function buildProfileJsonLd(site: SiteSettings, locale: Locale) {
  const id = ids(site.seo.siteUrl);
  const url = toAbsoluteUrl(site.seo.siteUrl, `/${locale}/about`);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${url}#profile`,
        url,
        name: `${site.brand.founder}: ${localizeCopy(site.profile.role, locale)}`,
        inLanguage: locale,
        isPartOf: { "@id": id.website },
        mainEntity: { "@id": id.person },
      },
      buildPersonNode(site, locale),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: site.brand.name, item: getLocaleHomeUrl(site.seo.siteUrl, locale) },
          { "@type": "ListItem", position: 2, name: ui(locale).chrome.footerAbout, item: url },
        ],
      },
    ],
  };
}

/** Organization, founder and website, linked by @id so search engines treat them as one entity. */
export function buildSiteJsonLd(site: SiteSettings, locale: Locale, shipped: CaseStudyMeta[]) {
  const id = ids(site.seo.siteUrl);
  const profiles = socialProfiles(site, "organization");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "ProfessionalService"],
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
        // The languages Ahmed works with clients in, not the languages the site is translated into.
        // availableLanguage is not a ProfessionalService property, so it lives on the ContactPoint.
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer service",
          email: site.contact.email,
          availableLanguage: ["English", "French"],
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Tunis",
          addressCountry: "TN",
        },
        knowsAbout: site.services.map((service) => localizeCopy(service.name, locale)),
        sameAs: profiles,
        makesOffer: site.services.map((service) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: localizeCopy(service.name, locale),
            description: localizeCopy(service.summary, locale),
          },
        })),
      },
      buildPersonNode(site, locale),
      {
        "@type": "WebSite",
        "@id": id.website,
        url: site.seo.siteUrl,
        name: site.brand.name,
        inLanguage: [...locales],
        publisher: { "@id": id.organization },
      },
      {
        "@type": "ItemList",
        name: ui(locale).meta.shippedProducts,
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

/** The work index: a collection page whose ItemList enumerates the case studies listed on it. */
export function buildWorkIndexJsonLd(site: SiteSettings, locale: Locale, studies: CaseStudyMeta[]) {
  const id = ids(site.seo.siteUrl);
  const url = toAbsoluteUrl(site.seo.siteUrl, `/${locale}/work`);
  const name = ui(locale).chrome.footerWork;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        url,
        name,
        inLanguage: locale,
        isPartOf: { "@id": id.website },
        mainEntity: { "@id": `${url}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#list`,
        name,
        numberOfItems: studies.length,
        itemListElement: studies.map((study, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: getCaseStudyUrl(site.seo.siteUrl, locale, study.slug),
          name: localizeCopy(study.title, locale),
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: site.brand.name, item: getLocaleHomeUrl(site.seo.siteUrl, locale) },
          { "@type": "ListItem", position: 2, name, item: url },
        ],
      },
    ],
  };
}

/**
 * Case study as an Article (with real publish/modify dates). A shipped product with a free plan also gets
 * a Product with a 0 USD offer; it deliberately carries no rating or review, since there are none on this site.
 */
export function buildCaseStudyJsonLd(site: SiteSettings, locale: Locale, meta: CaseStudyMeta) {
  const id = ids(site.seo.siteUrl);
  const url = getCaseStudyUrl(site.seo.siteUrl, locale, meta.slug);
  const title = localizeCopy(meta.title, locale);
  const description = localizeCopy(meta.summary, locale);
  const liveUrl = meta.privacy === "public" ? meta.publicLinks.liveUrl : undefined;
  const pageImage = toAbsoluteUrl(site.seo.siteUrl, getOgImagePath(site, locale, meta.slug));
  const author = {
    "@type": "Person",
    "@id": id.person,
    name: site.brand.founder,
    url: toAbsoluteUrl(site.seo.siteUrl, `/${locale}/about`),
  };
  const publisher = {
    "@type": ["Organization", "ProfessionalService"],
    "@id": id.organization,
    name: site.brand.name,
    url: site.seo.siteUrl,
    logo: { "@type": "ImageObject", url: toAbsoluteUrl(site.seo.siteUrl, "/icons/icon-512.png") },
    sameAs: socialProfiles(site, "organization"),
  };
  const productImage = toAbsoluteUrl(site.seo.siteUrl, meta.icon ?? meta.previewMedia[0].src);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Article", "CreativeWork"],
        "@id": `${url}#case-study`,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        name: title,
        headline: title,
        description,
        url,
        inLanguage: locale,
        ...(meta.datePublished ? { datePublished: meta.datePublished } : {}),
        ...(meta.dateModified ? { dateModified: meta.dateModified } : {}),
        dateCreated: String(meta.year),
        keywords: meta.stack.map((item) => localizeText(item, locale)).join(", "),
        image: pageImage,
        // Inlined (not just @id refs) so the author and publisher resolve within this page's own JSON-LD.
        author: author,
        creator: { "@id": id.person },
        publisher: publisher,
        isPartOf: { "@id": id.website },
        ...(liveUrl && meta.hasFreePlan ? { about: { "@id": `${url}#product` } } : {}),
      },
      ...(liveUrl && meta.hasFreePlan
        ? [
            {
              "@type": "Product",
              "@id": `${url}#product`,
              name: title,
              description,
              image: productImage,
              url: liveUrl,
              brand: { "@type": "Brand", name: title },
              offers: {
                "@type": "AggregateOffer",
                url: liveUrl,
                lowPrice: "0",
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
              },
            },
          ]
        : []),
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
            name: ui(locale).chrome.footerWork,
            item: toAbsoluteUrl(site.seo.siteUrl, `/${locale}/work`),
          },
          { "@type": "ListItem", position: 3, name: title, item: url },
        ],
      },
    ],
  };
}
