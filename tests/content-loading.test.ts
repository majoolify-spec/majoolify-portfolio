import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { locales } from "../lib/locale";
import { caseStudyMetaSchema, homeContentSchema, siteSettingsSchema } from "../lib/schemas";

/** Paths of localized { en, fr, ... } fields that are missing a locale. */
function missingTranslations(value: unknown, path = ""): string[] {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  if (!Array.isArray(value) && typeof record.en === "string") {
    return locales.filter((locale) => typeof record[locale] !== "string" || !record[locale]).map((locale) => `${path}.${locale}`);
  }
  return Object.entries(record).flatMap(([key, child]) => missingTranslations(child, `${path}.${key}`));
}

async function readJson(pathname: string) {
  const raw = await readFile(resolve(process.cwd(), pathname), "utf8");
  return JSON.parse(raw);
}

describe("content loading", () => {
  it("parses shared site settings and every locale's home file", async () => {
    const rawSite = await readJson("content/site.json");
    const site = siteSettingsSchema.parse(rawSite);
    const homes = await Promise.all(
      locales.map(async (locale) => homeContentSchema.parse(await readJson(`content/locales/${locale}/home.json`))),
    );

    expect(site.brand.name).toBe("Majoolify");
    expect(missingTranslations(rawSite)).toEqual([]);
    expect(homes[0].hero.title).toContain("ship software products");
    expect(homes[1].hero.title).toContain("produits logiciels");
    // Every translation keeps the English structure.
    for (const home of homes) {
      expect(home.hero.stats).toHaveLength(homes[0].hero.stats.length);
      expect(home.process.steps).toHaveLength(homes[0].process.steps.length);
    }
  });

  it("parses all case study directories and validates required files", async () => {
    const caseStudiesRoot = resolve(process.cwd(), "content", "case-studies");
    const entries = await readdir(caseStudiesRoot, { withFileTypes: true });
    const slugs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    const studies = await Promise.all(
      slugs.map(async (slug) => {
        const basePath = join("content", "case-studies", slug);
        const value = await readJson(`${basePath}/meta.json`);
        for (const locale of locales) {
          const body = await readFile(resolve(process.cwd(), `${basePath}/${locale}.mdx`), "utf8");
          // Internal links stay in the page's language.
          const links = body.match(/\]\(\/[a-z]{2}\//g) ?? [];
          expect(links.every((link) => link === `](/${locale}/`), `${slug}/${locale}.mdx`).toBe(true);
        }
        expect(missingTranslations(value), slug).toEqual([]);
        return caseStudyMetaSchema.parse(value);
      }),
    );

    expect(slugs.length).toBeGreaterThan(0);
    expect(studies).toHaveLength(slugs.length);
    expect(studies.every((study) => slugs.includes(study.slug))).toBe(true);
    expect(studies.some((study) => study.privacy === "redacted")).toBe(true);
  });
});
