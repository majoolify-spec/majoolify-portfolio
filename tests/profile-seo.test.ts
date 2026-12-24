import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { caseStudyMetaSchema, siteSettingsSchema } from "../lib/schemas";
import { ui } from "../lib/ui-copy";
import {
  buildCaseStudyJsonLd,
  buildProfileJsonLd,
  buildRootMetadata,
  buildSiteJsonLd,
  buildWorkIndexJsonLd,
} from "../lib/site-metadata";

async function loadSite() {
  const raw = await readFile(resolve(process.cwd(), "content/site.json"), "utf8");
  return siteSettingsSchema.parse(JSON.parse(raw));
}

describe("profile and SEO metadata", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("describes Ahmed as a Person with skills and languages on the about page", async () => {
    const site = await loadSite();
    const jsonLd = buildProfileJsonLd(site, "en");
    const [page, person] = jsonLd["@graph"] as Array<Record<string, unknown>>;

    expect(page["@type"]).toBe("ProfilePage");
    expect(page.mainEntity).toEqual({ "@id": person["@id"] });
    expect(person.name).toBe("Ahmed Majoul");
    expect(person.knowsLanguage).toEqual(["English", "French"]);
    expect(person.knowsAbout).toEqual(expect.arrayContaining(["TypeScript", "Next.js 16", "Expo"]));
  });

  it("uses the same Person @id on the home page graph", async () => {
    const site = await loadSite();
    const home = buildSiteJsonLd(site, "fr", [])["@graph"] as Array<Record<string, unknown>>;
    const about = buildProfileJsonLd(site, "fr")["@graph"] as Array<Record<string, unknown>>;

    const homePerson = home.find((node) => node["@type"] === "Person");
    expect(homePerson?.["@id"]).toBe(about[1]["@id"]);
    expect(homePerson?.jobTitle).toBe("Développeur full-stack");
  });

  it("adds the Search Console tag only when the token is configured", async () => {
    const site = await loadSite();
    expect(buildRootMetadata(site, "en").verification).toBeUndefined();

    vi.stubEnv("GOOGLE_SITE_VERIFICATION", "abc123token");
    expect(buildRootMetadata(site, "en").verification).toEqual({ google: "abc123token" });
  });
});

type Node = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("case study and work index structured data", () => {
  async function loadMeta(slug: string) {
    const raw = await readFile(resolve(process.cwd(), `content/case-studies/${slug}/meta.json`), "utf8");
    return caseStudyMetaSchema.parse(JSON.parse(raw));
  }

  it("emits Article with real dates and a free Product, without ratings or SoftwareApplication", async () => {
    const site = await loadSite();
    const meta = await loadMeta("wishfora");
    const graph = buildCaseStudyJsonLd(site, "de", meta)["@graph"] as Node[];
    const article = graph.find((node) => [node["@type"]].flat().includes("Article"));
    const product = graph.find((node) => node["@type"] === "Product");

    expect(article?.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(article?.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(article?.author.name).toBe("Ahmed Majoul");
    expect(article?.inLanguage).toBe("de");
    expect(product?.offers).toMatchObject({ "@type": "AggregateOffer", lowPrice: "0", priceCurrency: "USD" });
    expect(product?.image).toContain("https://");
    expect(JSON.stringify(graph)).not.toMatch(/SoftwareApplication|aggregateRating|"review"/);
  });

  it("emits no Product for a case study without a live free product", async () => {
    const site = await loadSite();
    const meta = await loadMeta("video-task-automation");
    const graph = buildCaseStudyJsonLd(site, "en", meta)["@graph"] as Node[];
    expect(graph.some((node) => node["@type"] === "Product")).toBe(false);
    expect(graph[0].datePublished).toBeTruthy();
  });

  it("does not promise concept projects in the work page description", () => {
    for (const locale of ["en", "fr", "ar", "es", "de", "it"] as const) {
      expect(ui(locale).meta.workDescription).not.toMatch(/concept|konzept|أفكار/i);
    }
  });

  it("lists the case studies on the work index and keeps availableLanguage off the organization", async () => {
    const site = await loadSite();
    const meta = await loadMeta("promptvar");
    const index = buildWorkIndexJsonLd(site, "fr", [meta])["@graph"] as Node[];
    const list = index.find((node) => node["@type"] === "ItemList");
    expect(list?.itemListElement[0]).toMatchObject({ position: 1, name: "PromptVar" });

    const org = (buildSiteJsonLd(site, "en", [])["@graph"] as Node[])[0];
    expect(org["@type"]).toEqual(["Organization", "ProfessionalService"]);
    expect(org.availableLanguage).toBeUndefined();
    expect(org.contactPoint.availableLanguage).toEqual(["English", "French"]);
    expect(org.sameAs.length).toBeGreaterThan(0);
  });
});
