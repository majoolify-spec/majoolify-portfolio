import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { locales } from "../lib/locale";
import { getOgImagePath } from "../lib/og";
import { generatedOgImages } from "../lib/og-images.generated";
import type { SiteSettings } from "../lib/schemas";

const site = { seo: { defaultOgImage: "/og/home-en.jpg" } } as SiteSettings;

describe("share images", () => {
  it("lists only files that exist in public/", () => {
    for (const path of generatedOgImages) {
      expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
    }
  });

  it("uses the case study image for its locale", () => {
    expect(getOgImagePath(site, "fr", "wishfora")).toBe("/og/wishfora-fr.jpg");
  });

  it("falls back to the localized home image for studies without one", () => {
    expect(getOgImagePath(site, "fr", "brand-new-study")).toBe("/og/home-fr.jpg");
    expect(getOgImagePath(site, "en")).toBe("/og/home-en.jpg");
  });

  it("has a home and case study image for every locale", () => {
    for (const locale of locales) {
      expect(getOgImagePath(site, locale)).toBe(`/og/home-${locale}.jpg`);
      expect(getOgImagePath(site, locale, "wishfora")).toBe(`/og/wishfora-${locale}.jpg`);
    }
  });

  it("falls back to the localized home image when a study has no image", () => {
    expect(getOgImagePath(site, "ar", "confidential-agency-dashboard")).toBe("/og/home-ar.jpg");
  });
});
