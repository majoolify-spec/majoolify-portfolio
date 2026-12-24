import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("security headers", () => {
  it("sends the basic browser guards on every page", async () => {
    const rules = await nextConfig.headers!();
    const everyPage = rules.find((rule) => rule.source === "/:path*");
    const byKey = Object.fromEntries(everyPage?.headers.map((header) => [header.key, header.value]) ?? []);

    expect(byKey["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
    expect(byKey["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("keeps the stricter dashboard rules after the general one", async () => {
    const sources = (await nextConfig.headers!()).map((rule) => rule.source);

    expect(sources.indexOf("/command-center")).toBeGreaterThan(sources.indexOf("/:path*"));
  });
});
