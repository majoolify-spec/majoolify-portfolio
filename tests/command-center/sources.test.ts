import { createVerify, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SEARCH_ACCESS } from "../../lib/command-center/config";
import { lock } from "../../lib/command-center/google-access";
import { readBing } from "../../lib/command-center/sources/bing";
import { readEmail } from "../../lib/command-center/sources/email";
import { readGithub } from "../../lib/command-center/sources/github";
import { googleToken } from "../../lib/command-center/sources/google";
import { readLaunches } from "../../lib/command-center/sources/launches";
import { readMoney } from "../../lib/command-center/sources/money";
import { readSearch } from "../../lib/command-center/sources/search";
import { parseChromeListing } from "../../lib/command-center/sources/stores";
import { readBill, readVercel } from "../../lib/command-center/sources/vercel";
import { readWebsites } from "../../lib/command-center/sources/websites";

const NOW = Date.parse("2026-12-13T09:00:00Z");
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
/** Answers each address with the first rule whose text it contains. */
function answer(rules: Record<string, unknown>) {
  fetchMock.mockImplementation(async (url) => {
    const rule = Object.entries(rules).find(([part]) => url.includes(part));
    if (!rule) throw new Error(`No answer prepared for ${url}`);
    const value = typeof rule[1] === "function" ? (rule[1] as (url: string) => unknown)(url) : rule[1];
    return value instanceof Response ? value : new Response(typeof value === "string" ? value : JSON.stringify(value));
  });
}
const bodyOf = (call: number) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body));

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });

let kept: string | null;
const connectOwner = (locked: string | null) => void (kept = locked);

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "a-secret");
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
  vi.stubEnv("COMMAND_CENTER_TOKEN", "token");
  vi.stubEnv("WISHFORA_SUPABASE_URL", "https://wishfora.example");
  vi.stubEnv("WISHFORA_SUPABASE_KEY", "public");
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_SERVICE_ACCOUNT", JSON.stringify({ client_email: "reader@example.com", private_key: privateKey }));
  vi.stubEnv("VERCEL_API_TOKEN", "vercel-token");
  vi.stubEnv("VERCEL_TEAM_ID", "team_1");
  vi.stubEnv("COMMAND_CENTER_VERCEL_PROJECTS", JSON.stringify({ Wishfora: "prj_w", PromptVar: "prj_p" }));
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("Google access is asked for with a signed, read-only request", async () => {
  answer({ "oauth2.googleapis.com": { access_token: "t" } });
  expect(await googleToken("scope.readonly", NOW)).toBe("t");
  const [head, body, signature] = String(new URLSearchParams(String(fetchMock.mock.calls[0][1]?.body)).get("assertion")).split(".");
  expect(createVerify("RSA-SHA256").update(`${head}.${body}`).verify(publicKey, signature, "base64url")).toBe(true);
  expect(JSON.parse(Buffer.from(body, "base64url").toString())).toMatchObject({ iss: "reader@example.com", scope: "scope.readonly", iat: NOW / 1000 });
});

test("Search Console is read with the owner's permission, and says so when there is none", async () => {
  connectOwner(lock("long-lived"));
  answer({ command_center_load: () => ({ sources: { googleAccess: { data: kept } } }), "oauth2.googleapis.com": { access_token: "t" }, "/sitemaps": {}, "/searchAnalytics": {} });
  await readSearch(NOW);
  const asked = fetchMock.mock.calls.find(([url]) => url.includes("oauth2"));
  expect(Object.fromEntries(new URLSearchParams(String(asked?.[1]?.body)))).toEqual({ grant_type: "refresh_token", refresh_token: "long-lived", client_id: "client", client_secret: "client-secret" });
  expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({ authorization: "Bearer t" });

  for (const nothing of [null, "changed.by.someone", lock("long-lived").slice(0, -4) + "AAAA"]) {
    connectOwner(nothing);
    await expect(readSearch(NOW)).rejects.toThrow(SEARCH_ACCESS);
  }
  connectOwner(lock("taken-back"));
  answer({ command_center_load: () => ({ sources: { googleAccess: { data: kept } } }), "oauth2.googleapis.com": () => new Response('{"error":"invalid_grant"}', { status: 400 }) });
  await expect(readSearch(NOW)).rejects.toThrow(SEARCH_ACCESS);
});

test("Search Console: days Google leaves out become zeros, up to the newest published day", async () => {
  connectOwner(lock("long-lived"));
  answer({
    command_center_load: () => ({ sources: { googleAccess: { data: kept } } }),
    "oauth2.googleapis.com": { access_token: "t" },
    "/sitemaps": { sitemap: [{ path: "https://x/sitemap.xml", errors: "2", warnings: "0" }] },
    "wishfora.com/searchAnalytics": { rows: [{ keys: ["2026-12-09"], clicks: 1, impressions: 10, position: 4 }, { keys: ["2026-12-11"], clicks: 2, impressions: 30, position: 5 }] },
    "/searchAnalytics": { rows: undefined },
  });
  const { days, sitemaps } = await readSearch(NOW);
  const wishfora = days.filter((day) => day.product === "Wishfora");
  expect(wishfora).toHaveLength(180);
  expect(wishfora.slice(-3).map((day) => [day.date, day.impressions, day.position])).toEqual([["2026-12-09", 10, 4], ["2026-12-10", 0, null], ["2026-12-11", 30, 5]]);
  expect(days.filter((day) => day.product === "PromptVar").at(-1)).toMatchObject({ date: "2026-12-11", impressions: 0 });
  expect(sitemaps[0]).toMatchObject({ product: "Wishfora", errors: 2 });
});

describe("Vercel", () => {
  const deploy = { deployments: [{ state: "READY", created: NOW, inspectorUrl: "https://vercel.com/x" }] };

  test("reads the newest deploy and failures of known projects", async () => {
    answer({ "/v6/deployments": deploy, "/v2/observability": { data: [{ timestamp: "2026-12-12T00:00:00.000Z", project_id: "prj_p", vercel_request_count_sum: 3 }, { timestamp: "2026-12-12T00:00:00.000Z", project_id: "prj_other", vercel_request_count_sum: 9 }] } });
    const { deploys, failures } = await readVercel(NOW);
    expect(deploys.map((item) => [item.product, item.state])).toEqual([["Wishfora", "READY"], ["PromptVar", "READY"]]);
    expect(failures).toEqual([{ product: "PromptVar", date: "2026-12-12", count: 3 }]);
    expect(bodyOf(2)).toMatchObject({ filter: "http_status ge 500", scope: { ownerId: "team_1" } });
  });

  test("keeps the deploys when the failures are refused", async () => {
    answer({ "/v6/deployments": deploy, "/v2/observability": () => new Response("{}", { status: 402 }) });
    expect((await readVercel(NOW)).failures).toBeNull();
  });

  test("adds up the bill line by line and keeps the plan apart", async () => {
    const lines = [{ ServiceName: "Pro", BilledCost: 20 }, { ServiceName: "Storage", BilledCost: "1.5" }, { ServiceName: "Storage", BilledCost: 2 }, { ServiceName: "Images", BilledCost: 0.25 }];
    answer({ "/v1/billing/charges": `${lines.map((line) => JSON.stringify(line)).join("\n")}\n` });
    expect(await readBill(NOW)).toEqual({ from: "2026-12-01", to: "2026-12-13", plan: 20, usage: 3.75, services: [{ name: "Storage", cost: 3.5 }, { name: "Images", cost: 0.25 }] });
    expect(fetchMock.mock.calls[0][0]).toContain("from=2026-12-01T00:00:00.000Z&to=2026-12-14T00:00:00.000Z");
  });
});

describe("Paddle", () => {
  const price = (product_id: string, amount = "1900", interval?: string) => ({ product_id, unit_price: { amount, currency_code: "USD" }, billing_cycle: interval ? { interval, frequency: 1 } : null });
  beforeEach(() => {
    vi.stubEnv("PADDLE_READ_KEY", "paddle-key");
    vi.stubEnv("COMMAND_CENTER_PADDLE_PRODUCTS", JSON.stringify({ pro_w: "Wishfora", pro_v: "ViewportKit" }));
  });
  const sale = (product: string, earnings: string, adjusted?: string) => ({ created_at: "2026-12-01T10:00:00Z", items: [{ quantity: 1, price: price(product) }], details: { payout_totals: { earnings, currency_code: "USD" }, adjusted_payout_totals: adjusted ? { earnings: adjusted, currency_code: "USD" } : null } });

  test("counts what is left after fees and refunds, and yearly plans by the month", async () => {
    answer({
      "/transactions?after=2": { data: [sale("pro_v", "1700")], meta: { pagination: { has_more: false } } },
      "/transactions": { data: [sale("pro_w", "800"), sale("pro_w", "800", "0"), sale("pro_unknown", "999")], meta: { pagination: { has_more: true, next: "https://api.paddle.com/transactions?after=2" } } },
      "/subscriptions": { data: [{ items: [{ quantity: 1, price: price("pro_v", "1900", "month") }] }, { items: [{ quantity: 1, price: price("pro_v", "12000", "year") }] }] },
    });
    const { sales, subscriptions } = await readMoney(NOW);
    expect(sales.map((item) => [item.product, item.amount])).toEqual([["Wishfora", 8], ["Wishfora", 0], ["ViewportKit", 17]]);
    expect(subscriptions.map((item) => item.monthly)).toEqual([19, 10]);
  });

  test("never sends the key to another address", async () => {
    answer({ "/transactions": { data: [], meta: { pagination: { has_more: true, next: "https://elsewhere.example/transactions" } } }, "/subscriptions": { data: [] } });
    await readMoney(NOW);
    expect(fetchMock.mock.calls.every(([url]) => url.startsWith("https://api.paddle.com/"))).toBe(true);
  });
});

test("Brevo, Bing, GitHub and Product Hunt", async () => {
  vi.stubEnv("COMMAND_CENTER_GITHUB_REPOS", JSON.stringify({ Wishfora: "me/site@master" }));
  const run = { workflow_id: 1, name: "Verify", status: "completed", created_at: "2026-12-12T00:00:00Z", html_url: "https://github.com/x" };
  answer({
    "api.brevo.com": { reports: [{ date: "2026-12-12", requests: 10, delivered: 8, hardBounces: 1, softBounces: 1, blocked: 0, uniqueOpens: 4 }] },
    "ssl.bing.com": (url: string) => ({ d: url.includes("wishfora") ? [{ Date: "/Date(1765440000000-0800)/", Clicks: 1, Impressions: 7 }] : [] }),
    "api.github.com": {
      workflow_runs: [
        { ...run, conclusion: "success" },
        { ...run, conclusion: "failure" },
        { ...run, workflow_id: 2, name: "Moved elsewhere", conclusion: "failure", created_at: "2026-12-06T08:59:00Z" },
      ],
    },
    "api.producthunt.com": { data: { viewer: { user: { madePosts: { edges: [{ node: { name: "ViewportKit 2.0", votesCount: 5, commentsCount: 1, featuredAt: null, createdAt: "2026-12-14T08:00:00Z", url: "https://ph" } }, { node: { name: "Something else" } }] } } } } },
  });
  expect((await readEmail()).days).toEqual([{ date: "2026-12-12", sent: 10, delivered: 8, bounced: 2, opened: 4 }]);
  expect((await readBing()).days).toEqual([{ date: "2025-12-11", product: "Wishfora", clicks: 1, impressions: 7 }]);
  expect((await readGithub(NOW)).runs).toEqual([{ product: "Wishfora", name: "Verify", conclusion: "success", createdAt: "2026-12-12T00:00:00Z", url: "https://github.com/x" }]);
  expect((await readLaunches()).launches).toMatchObject([{ product: "ViewportKit", date: "2026-12-14", votes: 5 }]);
});

test("a refused key is explained without showing it", async () => {
  vi.stubEnv("BING_WEBMASTER_KEY", "very-secret");
  answer({ "ssl.bing.com": () => new Response("no", { status: 401 }) });
  await expect(readBing()).rejects.toThrow(/^Bing did not accept the key$/);
});

test("a website counts as down only after two failed tries", async () => {
  let tries = 0;
  answer({ wishfora: () => new Response("", { status: (tries += 1) === 1 ? 500 : 200 }), promptvar: () => new Response("", { status: 503 }), "": "ok" });
  const { sites } = await readWebsites();
  expect(sites.map((site) => [site.name, site.ok, site.status])).toEqual([["Wishfora", true, 200], ["PromptVar", false, 503], ["ViewportKit", true, 200], ["Majoolify", true, 200]]);
});

test("the Chrome listing", () => {
  const page = (rating: string, users: string) => `<style>.x{}</style><div>${rating}</div><div>Extension<a>Tools</a>${users}</div><ul><li><div>Version</div><div>1.4.1</div></li></ul>`;
  expect(parseChromeListing(page("<span>No ratings</span>", "<b>2 users</b>"))).toEqual({ version: "1.4.1", users: 2, rating: null, ratings: 0 });
  expect(parseChromeListing(page('<span title="4.5 out of 5">4.5 out of 5</span><p>12 ratings</p>', "<b>1,000+ users</b>"))).toEqual({ version: "1.4.1", users: 1000, rating: 4.5, ratings: 12 });
  expect(() => parseChromeListing("<p>Sorry</p>")).toThrow("has changed");
});
