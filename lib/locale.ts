export const locales = ["en", "fr"] as const;

export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}

export function alternateLocale(locale: Locale): Locale {
  return locale === "en" ? "fr" : "en";
}

export function localizeCopy<T>(value: Record<Locale, T>, locale: Locale): T {
  return value[locale];
}

export function localizeText(value: string | Record<Locale, string>, locale: Locale): string {
  return typeof value === "string" ? value : value[locale];
}
