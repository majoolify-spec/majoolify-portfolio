import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { siteSettingsSchema } from "../lib/schemas";
import { buildProfileJsonLd, buildRootMetadata, buildSiteJsonLd } from "../lib/site-metadata";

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
    expect(person.knowsAbout).toEqual(expect.arrayContaining(["Figma", "Next.js 16", "Expo"]));
  });

  it("uses the same Person @id on the home page graph", async () => {
    const site = await loadSite();
    const home = buildSiteJsonLd(site, "fr", [])["@graph"] as Array<Record<string, unknown>>;
    const about = buildProfileJsonLd(site, "fr")["@graph"] as Array<Record<string, unknown>>;

    const homePerson = home.find((node) => node["@type"] === "Person");
    expect(homePerson?.["@id"]).toBe(about[1]["@id"]);
    expect(homePerson?.jobTitle).toBe("Designer produit et ingénieur full-stack");
  });

  it("adds the Search Console tag only when the token is configured", async () => {
    const site = await loadSite();
    expect(buildRootMetadata(site, "en").verification).toBeUndefined();

    vi.stubEnv("GOOGLE_SITE_VERIFICATION", "abc123token");
    expect(buildRootMetadata(site, "en").verification).toEqual({ google: "abc123token" });
  });
});
