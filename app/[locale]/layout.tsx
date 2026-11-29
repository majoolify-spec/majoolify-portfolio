import type { Metadata } from "next";
import { getSiteSettings } from "../../lib/content";
import { fontClassNames } from "../../lib/fonts";
import { isLocale, locales, type Locale } from "../../lib/locale";
import { buildRootMetadata, siteViewport } from "../../lib/site-metadata";
import "../globals.css";

// The public site's root layout lives under [locale] so <html lang> matches the page language.
export const viewport = siteViewport;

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

  return (
    <html
      lang={toLocale(locale)}
      className={`${fontClassNames} h-full scroll-smooth antialiased`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
