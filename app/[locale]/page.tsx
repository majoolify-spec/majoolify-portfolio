import type { Metadata } from "next";
import { getHomeContent, getSiteSettings, getVisibleCaseStudies, resolveLocale } from "../../lib/content";
import { isLocale, locales, localizeCopy, otherLocales } from "../../lib/locale";
import { getHomeLanguageAlternates, getLocaleHomeUrl, getOgLocale } from "../../lib/seo";
import { ogImageEntries } from "../../lib/site-metadata";
import { MarketingPage } from "../../components/marketing-page";

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    // The page renders the 404; throwing here would bypass app/[locale]/not-found.tsx.
    return {};
  }
  const resolvedLocale = locale;
  const [home, site] = await Promise.all([
    getHomeContent(resolvedLocale),
    getSiteSettings(),
  ]);
  const canonicalUrl = getLocaleHomeUrl(site.seo.siteUrl, resolvedLocale);
  const images = ogImageEntries(site, resolvedLocale, `${site.brand.name}: ${localizeCopy(site.brand.taglines, resolvedLocale)}`);

  return {
    // The home title already names the studio, so skip the "| Majoolify" template.
    title: { absolute: home.seo.title },
    description: home.seo.description,
    alternates: {
      canonical: canonicalUrl,
      languages: getHomeLanguageAlternates(site.seo.siteUrl),
    },
    keywords: site.seo.keywords,
    openGraph: {
      type: "website",
      title: home.seo.title,
      description: home.seo.description,
      url: canonicalUrl,
      locale: getOgLocale(resolvedLocale),
      alternateLocale: otherLocales(resolvedLocale).map(getOgLocale),
      images: images.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: home.seo.title,
      description: home.seo.description,
      images: images.twitter,
    },
  };
}

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = resolveLocale(locale);
  const [site, home, caseStudies] = await Promise.all([
    getSiteSettings(),
    getHomeContent(resolvedLocale),
    getVisibleCaseStudies(),
  ]);

  return (
    <MarketingPage
      locale={resolvedLocale}
      site={site}
      home={home}
      caseStudies={caseStudies}
    />
  );
}
