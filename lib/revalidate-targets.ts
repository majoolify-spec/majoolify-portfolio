import { locales, type Locale } from "./locale";

export type RevalidationTargets = {
  tags: string[];
  paths: string[];
};

export function getSiteRevalidationTargets(): RevalidationTargets {
  return {
    tags: ["site", "case-study:index", ...locales.map((locale) => `home:${locale}`)],
    paths: [...locales.map((locale) => `/${locale}`), "/admin"],
  };
}

export function getHomeRevalidationTargets(locale: Locale): RevalidationTargets {
  return {
    tags: ["site", `home:${locale}`],
    paths: [`/${locale}`, "/admin"],
  };
}

export function getCaseStudyRevalidationTargets(slug: string): RevalidationTargets {
  return {
    tags: ["site", "case-study:index", ...locales.map((locale) => `case-study:${slug}:${locale}`)],
    paths: [
      ...locales.map((locale) => `/${locale}`),
      "/admin",
      `/admin/case-studies/${slug}`,
      ...locales.map((locale) => `/${locale}/work/${slug}`),
    ],
  };
}
