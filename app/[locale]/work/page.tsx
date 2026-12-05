import type { Metadata } from "next";
import { WorkIndexPage } from "../../../components/standalone-pages";
import { getHomeContent, getSiteSettings, getVisibleCaseStudies, resolveLocale } from "../../../lib/content";
import { isLocale, locales } from "../../../lib/locale";
import { buildPublicPageMetadata } from "../../../lib/public-page-metadata";
import { buildWorkIndexJsonLd, serializeJsonLd } from "../../../lib/site-metadata";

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
  const site = await getSiteSettings();
  return buildPublicPageMetadata(site, resolvedLocale, "work");
}

export default async function WorkPage({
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
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(buildWorkIndexJsonLd(site, resolvedLocale, caseStudies)),
        }}
      />
      <WorkIndexPage
        locale={resolvedLocale}
        site={site}
        home={home}
        caseStudies={caseStudies}
      />
    </>
  );
}
