import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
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

  it("uses the English images for languages without their own", () => {
    expect(getOgImagePath(site, "de", "wishfora")).toBe("/og/wishfora-en.jpg");
    expect(getOgImagePath(site, "ar")).toBe("/og/home-en.jpg");
  });
});
