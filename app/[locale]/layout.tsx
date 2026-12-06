import type { Metadata } from "next";
import { SiteAnalytics } from "../../components/site-analytics";
import { getSiteSettings } from "../../lib/content";
import { fontClassNames } from "../../lib/fonts";
import { isLocale, localeDirection, locales, type Locale } from "../../lib/locale";
import { ui } from "../../lib/ui-copy";
import { buildRootMetadata, publicSiteViewport } from "../../lib/site-metadata";
import { themeInitScript } from "../../lib/theme";
import "../globals.css";

// The public site's root layout lives under [locale] so <html lang> matches the page language.
export const viewport = publicSiteViewport;

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

function toLocale(value: string): Locale {
  // Unknown segments (e.g. /typo) still render the localized 404 inside this layout.
  return isLocale(value) ? value : "en";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const site = await getSiteSettings();
  return buildRootMetadata(site, toLocale(locale));
}

export default async function LocaleRootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const resolvedLocale = toLocale(locale);

  return (
    // The theme script sets data-theme before hydration, so React must not flag the difference.
    <html
      lang={resolvedLocale}
      dir={localeDirection(resolvedLocale)}
      className={`${fontClassNames} h-full scroll-smooth antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Ahrefs Web Analytics is cookieless and aggregate, so it loads without the consent gate. */}
        <script src="https://analytics.ahrefs.com/analytics.js" data-key="3n9Sgo6v+za/VSsHYTe0NA" async />
      </head>
      <body className="min-h-full">
        {children}
        <SiteAnalytics locale={resolvedLocale} copy={ui(resolvedLocale).analytics} />
      </body>
    </html>
  );
}
