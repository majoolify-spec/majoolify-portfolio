import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function stubBrowser(consent: string | null, hostname = "majoolify.com", extra: Record<string, unknown> = {}) {
  const gtag = vi.fn();
  const umami = { track: vi.fn() };
  vi.stubGlobal("window", {
    localStorage: { getItem: () => consent, setItem: vi.fn() },
    location: { hostname },
    dispatchEvent: vi.fn(),
    gtag,
    umami,
  });
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0", ...extra });
  return { gtag, umami };
}

describe("analytics", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_GA4_MEASUREMENT_ID", "G-ABC1234");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "0b4d6d0e-1b8c-4f0e-9a3e-2f6c3f1a7d55");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends GA events only after the visitor allows analytics", async () => {
    const { gtag, umami } = stubBrowser("granted");
    const { trackEvent } = await import("../lib/analytics");

    trackEvent("generate_lead", { form: "contact" });

    expect(gtag).toHaveBeenCalledWith("event", "generate_lead", { form: "contact" });
    expect(umami.track).toHaveBeenCalledWith("generate_lead", { form: "contact" });
  });

  it("keeps GA silent before a choice but still counts cookieless", async () => {
    const { gtag, umami } = stubBrowser(null);
    const { trackEvent } = await import("../lib/analytics");

    trackEvent("generate_lead");

    expect(gtag).not.toHaveBeenCalled();
    expect(umami.track).toHaveBeenCalled();
  });

  it("sends nothing when the visitor declined", async () => {
    const { gtag, umami } = stubBrowser("denied");
    const { trackEvent } = await import("../lib/analytics");

    trackEvent("generate_lead");

    expect(gtag).not.toHaveBeenCalled();
    expect(umami.track).not.toHaveBeenCalled();
  });

  it("blocks cookieless counting for Global Privacy Control and local hosts", async () => {
    stubBrowser(null, "majoolify.com", { globalPrivacyControl: true });
    const gpc = await import("../lib/analytics");
    expect(gpc.isCookielessBlocked()).toBe(true);

    vi.resetModules();
    stubBrowser(null, "localhost");
    const local = await import("../lib/analytics");
    expect(local.isCookielessBlocked()).toBe(true);
  });

  it("ignores malformed IDs", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA4_MEASUREMENT_ID", "UA-123");
    vi.stubEnv("NEXT_PUBLIC_UMAMI_WEBSITE_ID", "not-an-id");
    const { GA4_MEASUREMENT_ID, UMAMI_WEBSITE_ID } = await import("../lib/analytics");

    expect(GA4_MEASUREMENT_ID).toBe("");
    expect(UMAMI_WEBSITE_ID).toBe("");
  });
});
