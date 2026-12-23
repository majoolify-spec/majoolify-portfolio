import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn(async () => new Response("{}", { status: 201 }));
let POST: (request: Request) => Promise<Response>;

function post(headers: Record<string, string> = {}, body: object = {}) {
  return POST(
    new Request("https://majoolify.com/api/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://majoolify.com",
        "x-forwarded-for": "203.0.113.1",
        ...headers,
      },
      body: JSON.stringify({
        locale: "en",
        name: "Test Sender",
        email: "sender@example.com",
        brief: "A project brief long enough.",
        ...body,
      }),
    }),
  );
}

describe("contact route", () => {
  beforeEach(async () => {
    vi.resetModules(); // a fresh in-memory limit store
    send.mockClear();
    vi.stubGlobal("fetch", send);
    vi.stubEnv("BREVO_API_KEY", "test-key");
    vi.stubEnv("CONTACT_FROM_EMAIL", "from@example.com");
    vi.stubEnv("CONTACT_TO_EMAIL", "to@example.com");
    POST = (await import("../app/api/contact/route")).POST;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends a normal single message", async () => {
    expect((await post()).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("counts one address as one sender whatever its User-Agent", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await post({ "user-agent": `agent-${i}` })).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("caps all addresses together", async () => {
    for (let i = 0; i < 10; i += 1) {
      expect((await post({ "x-forwarded-for": `198.51.100.${i}` })).status).toBe(200);
    }
    expect((await post({ "x-forwarded-for": "198.51.100.200" })).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(10);
  });

  it("does not let invalid requests use up the shared cap", async () => {
    for (let i = 0; i < 20; i += 1) {
      await post({ "x-forwarded-for": `198.51.100.${i}` }, { brief: "" });
    }
    expect((await post()).status).toBe(200);
  });

  it("refuses other origins and non-JSON requests", async () => {
    expect((await post({ origin: "https://evil.example" })).status).toBe(403);
    expect((await post({ "content-type": "text/plain" })).status).toBe(415);
    expect(send).not.toHaveBeenCalled();
  });
});
