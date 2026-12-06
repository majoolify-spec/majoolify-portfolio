import { describe, expect, it } from "vitest";
import { liveHref } from "../lib/case-study-order";

describe("liveHref", () => {
  it("points Wishfora links at the visitor's locale instead of the redirecting root", () => {
    expect(liveHref("https://www.wishfora.com/en", "fr")).toBe("https://www.wishfora.com/fr");
    expect(liveHref("https://www.wishfora.com/", "ar")).toBe("https://www.wishfora.com/ar");
  });

  it("leaves other products untouched", () => {
    expect(liveHref("https://promptvar.com", "fr")).toBe("https://promptvar.com");
    expect(liveHref("https://www.viewportkit.com", "de")).toBe("https://www.viewportkit.com");
  });
});
