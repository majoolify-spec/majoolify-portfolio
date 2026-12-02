export const locales = ["en", "fr", "ar", "es", "de", "it"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Each language's own name, shown in the language menu. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  ar: "العربية",
  es: "Español",
  de: "Deutsch",
  it: "Italiano",
};

const rtlLocales = new Set<Locale>(["ar"]);

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return rtlLocales.has(locale) ? "rtl" : "ltr";
}

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}

export function otherLocales(locale: Locale): Locale[] {
  return locales.filter((candidate) => candidate !== locale);
}

/** Localized content fields carry every locale; older content may still miss one, so fall back to English. */
export function localizeCopy<T>(value: Partial<Record<Locale, T>> & { en: T }, locale: Locale): T {
  return value[locale] ?? value.en;
}

export function localizeText(value: string | (Partial<Record<Locale, string>> & { en: string }), locale: Locale): string {
  return typeof value === "string" ? value : localizeCopy(value, locale);
}

/** Replaces `{name}` placeholders in a UI string. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
