import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { refresh } from "../../lib/command-center/refresh";

const NOW = Date.parse("2026-12-13T09:00:00Z");
const saves: { fn: string; body: Record<string, unknown> }[] = [];
let before: unknown;

beforeEach(() => {
  saves.length = 0;
  before = { sources: {}, readings: [], notes: [], done: [] };
  vi.stubEnv("NODE_ENV", "production");
  for (const name of ["WISHFORA", "PROMPTVAR"]) {
    vi.stubEnv(`${name}_SUPABASE_URL`, `https://${name.toLowerCase()}.example`);
    vi.stubEnv(`${name}_SUPABASE_KEY`, "public");
  }
  vi.stubEnv("COMMAND_CENTER_TOKEN", "token");
  vi.stubEnv("BREVO_API_KEY", "key");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const fn = /\/rpc\/(\w+)$/.exec(url)?.[1];
    if (fn === "command_center_load") return Response.json(before);
    if (fn === "command_center_totals") return Response.json([{ product: url.includes("promptvar") ? "PromptVar" : "Wishfora", active30: 5, paid: 1 }]);
    if (fn) {
      saves.push({ fn, body: JSON.parse(String(init?.body)) });
      // What Supabase really answers when a function returns nothing.
      return new Response(null, { status: 204 });
    }
    if (url.includes("brevo")) return new Response("{}", { status: 500 });
    return new Response("not a listing");
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("saves every source that is due, also when some fail", async () => {
  const { sources, readings } = await refresh(false, NOW);
  expect(saves.filter((save) => save.fn === "command_center_save_source").map((save) => save.body.p_id).sort()).toEqual(["email", "people", "replies", "stores", "websites"]);
  expect(sources.people).toMatchObject({ error: null });
  expect(sources.email).toMatchObject({ data: null, error: "Brevo answered with an error (500)" });
  expect(readings).toContainEqual({ date: "2026-12-13", product: "PromptVar", metric: "active30", value: 5 });
  expect(saves.at(-1)?.fn).toBe("command_center_save_readings");
});

test("a failed read keeps the last good numbers", async () => {
  const days = [{ date: "2026-12-12", sent: 1, delivered: 1, bounced: 0, opened: 0 }];
  before = { sources: { email: { data: { days }, okAt: "2026-12-13T06:00:00.000Z", triedAt: "2026-12-13T06:00:00.000Z", error: null } }, readings: [], notes: [], done: [] };
  const { sources } = await refresh(false, NOW);
  expect(sources.email).toMatchObject({ data: { days }, okAt: "2026-12-13T06:00:00.000Z", error: "Brevo answered with an error (500)" });
});

test("a submission goes live when its store shows the version, and is saved", async () => {
  const submission = { id: "a", product: "PromptVar", place: "Firefox", version: "1.4.3", note: null, state: "review", since: "2026-12-12" };
  const stores = [{ product: "PromptVar", store: "Firefox", version: "1.4.3", users: 0, rating: null, ratings: 0, url: "" }];
  const fresh = "2026-12-13T08:59:00.000Z";
  before = { sources: { submissions: { data: [submission] }, stores: { data: { stores }, okAt: fresh, triedAt: fresh, error: null } }, readings: [], notes: [], done: [] };
  const saved = await refresh(false, NOW);
  const live = { ...submission, state: "live", since: "2026-12-13" };
  expect(saved.submissions).toEqual([live]);
  expect(saved.sources).not.toHaveProperty("submissions");
  expect(saves.find((save) => save.body.p_id === "submissions")?.body.p_record).toEqual({ data: [live] });
});
