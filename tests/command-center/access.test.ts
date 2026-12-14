import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const getServerSession = vi.fn();
vi.mock("next-auth", () => ({ default: vi.fn(), getServerSession }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const { authOptions, getAdminAccess } = await import("../../lib/auth");
const { isOwner, requireOwner } = await import("../../lib/command-center/access");
const { isTimer } = await import("../../lib/command-center/cron");
const { unlock } = await import("../../lib/command-center/google-access");
const { loadSaved } = await import("../../lib/command-center/store");

type Callback = (input: Record<string, unknown>) => Promise<unknown>;
const callbacks = authOptions.callbacks as unknown as Record<"signIn" | "jwt" | "session", Callback>;
const google = { provider: "google" };
const github = { provider: "github" };

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTH_SECRET", "a-secret");
  vi.stubEnv("COMMAND_CENTER_EMAIL", "Owner@example.com");
  vi.stubEnv("GITHUB_ADMIN_USERS", "owner-login");
});
afterEach(() => {
  vi.unstubAllEnvs();
  getServerSession.mockReset();
});

/** The session a person ends up with after signing in. */
async function signedIn(account: object, profile: object, token: object = {}) {
  const next = await callbacks.jwt({ token: { ...token }, account, profile });
  return callbacks.session({ session: { user: {} }, token: next });
}

describe("signing in with Google", () => {
  test("lets only the owner's verified address in", async () => {
    expect(await callbacks.signIn({ account: google, profile: { email: "owner@example.com", email_verified: true } })).toBe(true);
    for (const profile of [{ email: "other@example.com", email_verified: true }, { email: "owner@example.com", email_verified: false }, { email: "owner@example.com" }, {}, undefined]) {
      expect(await callbacks.signIn({ account: google, profile })).toBe("/command-center?denied=1");
    }
  });

  test("lets nobody in while no owner is set", async () => {
    vi.stubEnv("COMMAND_CENTER_EMAIL", "");
    expect(await callbacks.signIn({ account: google, profile: { email: "", email_verified: true } })).toBe("/command-center?denied=1");
  });
});

describe("who may open the command center", () => {
  test("the owner", async () => {
    getServerSession.mockResolvedValue(await signedIn(google, { email: "owner@example.com", email_verified: true }));
    expect(await isOwner()).toBe(true);
    await expect(requireOwner()).resolves.toBeUndefined();
  });

  test("not a visitor, nor someone signed in to the content editor with GitHub", async () => {
    getServerSession.mockResolvedValue(null);
    expect(await isOwner()).toBe(false);
    getServerSession.mockResolvedValue(await signedIn(github, { login: "owner-login", email: "owner@example.com", email_verified: true }));
    expect(await isOwner()).toBe(false);
    await expect(requireOwner()).rejects.toThrow("Not signed in");
  });

  test("nobody when the site has no secret of its own", async () => {
    vi.stubEnv("AUTH_SECRET", "");
    getServerSession.mockResolvedValue({ user: { ownerEmail: "owner@example.com" } });
    expect(await isOwner()).toBe(false);
  });

  test("a changed owner takes effect at once", async () => {
    getServerSession.mockResolvedValue({ user: { ownerEmail: "owner@example.com" } });
    vi.stubEnv("COMMAND_CENTER_EMAIL", "new@example.com");
    expect(await isOwner()).toBe(false);
  });
});

test("the owner's Google session does not open the content editor, even after a GitHub one", async () => {
  const session = await signedIn(google, { email: "owner@example.com", email_verified: true, login: "owner-login" }, { githubLogin: "owner-login" });
  getServerSession.mockResolvedValue(session);
  expect((await getAdminAccess()).authorized).toBe(false);
  const editor = await signedIn(github, { login: "owner-login" }, { ownerEmail: "owner@example.com" });
  getServerSession.mockResolvedValue(editor);
  expect((await getAdminAccess()).authorized).toBe(true);
  expect(editor).toMatchObject({ user: { ownerEmail: undefined } });
});

test("without a secret of its own, the live site never falls back to the one in the public code", async () => {
  vi.resetModules();
  vi.stubEnv("AUTH_SECRET", "");
  const { authOptions: live } = await import("../../lib/auth");
  expect(live.secret).toMatch(/^[0-9a-f]{64}$/);
});

test("the timer needs its secret", () => {
  const request = (authorization?: string) => new Request("https://example.com", { headers: authorization ? { authorization } : {} });
  expect(isTimer(request("Bearer "))).toBe(false);
  vi.stubEnv("CRON_SECRET", "tick");
  expect(isTimer(request("Bearer tick"))).toBe(true);
  expect(isTimer(request("Bearer tock"))).toBe(false);
  expect(isTimer(request())).toBe(false);
});

describe("the owner's permission for Search Console", () => {
  const READ = "https://www.googleapis.com/auth/webmasters.readonly";
  const saves: Record<string, unknown>[] = [];
  const after = (account: object) => (authOptions.events as unknown as Record<"signIn", Callback>).signIn({ account });
  beforeEach(() => {
    saves.length = 0;
    vi.stubEnv("COMMAND_CENTER_TOKEN", "token");
    vi.stubEnv("WISHFORA_SUPABASE_URL", "https://wishfora.example");
    vi.stubEnv("WISHFORA_SUPABASE_KEY", "public");
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.endsWith("command_center_load")) return Response.json({ sources: { googleAccess: { data: "locked" }, email: { data: null } } });
      saves.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 204 });
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  test("is kept encrypted, and only when Google really gave it", async () => {
    await after({ provider: "google", scope: "openid email" });
    await after({ provider: "google", scope: "openid email", refresh_token: "long-lived" });
    await after({ provider: "github", scope: READ, refresh_token: "long-lived" });
    expect(saves).toEqual([]);
    await after({ provider: "google", scope: `openid ${READ}`, refresh_token: "long-lived" });
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({ p_id: "googleAccess" });
    expect(JSON.stringify(saves)).not.toContain("long-lived");
    const { data } = saves[0].p_record as { data: string };
    expect(unlock(data)).toBe("long-lived");
    vi.stubEnv("AUTH_SECRET", "another");
    expect(unlock(data)).toBeNull();
  });

  test("never reaches the page", async () => {
    expect(Object.keys((await loadSaved()).sources)).toEqual(["email"]);
  });

  test("a database that does not answer does not break the sign-in", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    await expect(after({ provider: "google", scope: READ, refresh_token: "long-lived" })).resolves.toBeUndefined();
    expect(JSON.stringify(log.mock.calls)).not.toContain("long-lived");
    log.mockRestore();
  });
});
