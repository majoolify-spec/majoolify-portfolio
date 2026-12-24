import "server-only";
import { EXTENSIONS, PORTFOLIO_URL, SITES } from "./config";
import { addDays, daysUpTo, toDay } from "./days";
import { PRODUCTS, type Product, type Saved, type SourceData, type SourceRecord, type Sources } from "./types";

/** Made-up numbers for local development and tests. They never reach the live page. */
export function sampleSaved(now = Date.now()): Saved {
  const today = toDay(now);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const around = (value: number) => Math.max(0, Math.round(value * (0.6 + random() * 0.8)));
  const counts = (days: number, level: number) =>
    daysUpTo(today, days)
      .map((date) => ({ date, count: around(level) }))
      .filter((day) => day.count);
  const size: Record<Product, number> = { Wishfora: 1, PromptVar: 2.2, ViewportKit: 0.6 };
  const okAt = new Date(now - 4 * 60_000).toISOString();
  const byDate = <T extends { date: string }>(rows: T[]) => rows.sort((a, b) => a.date.localeCompare(b.date));

  const data: SourceData = {
    search: {
      days: byDate(
        PRODUCTS.flatMap((product) =>
          daysUpTo(addDays(today, -2), 180).map((date, i) => {
            const trend = product === "ViewportKit" ? 1.6 - i / 150 : 0.4 + i / 130;
            const impressions = around(90 * size[product] * trend);
            return { date, product, impressions, clicks: Math.round(impressions * (0.01 + random() * 0.03)), position: impressions ? 34 - i / 12 + random() * 6 - size[product] * 3 : null };
          }),
        ),
      ),
      terms: PRODUCTS.flatMap((product) =>
        ["sample search", "another search", "longer sample search phrase", "fourth"].map((text, i) => ({ product, text: `${text} ${product.toLowerCase()}`, clicks: 6 - i, impressions: around(160 / (i + 1)), position: 4 + i * 5.3 })),
      ),
      pages: PRODUCTS.flatMap((product) => ["/", "/templates", "/pricing"].map((path, i) => ({ product, text: SITES[product].url + path, clicks: 9 - i * 3, impressions: around(300 / (i + 1)), position: 8 + i * 4 }))),
      sitemaps: PRODUCTS.map((product) => ({ product, path: `${SITES[product].url}/sitemap.xml`, errors: product === "PromptVar" ? 2 : 0, warnings: 0 })),
    },
    people: {
      products: PRODUCTS.map((product) => {
        const share = (value: number) => Math.round(value * size[product]);
        const logged = product !== "ViewportKit";
        return {
          product,
          people: share(60),
          used: share(38),
          returned: share(17),
          active30: share(21),
          active7: share(8),
          paid: share(3),
          joined: counts(180, 0.8 * size[product]),
          uses: counts(180, 3 * size[product]),
          visitors: logged ? counts(40, 14 * size[product]) : null,
          sources: logged ? [{ name: "Direct", count: 80 }, { name: "google.com", count: 41 }, { name: "producthunt.com", count: 12 }] : [],
        };
      }),
    },
    vercel: {
      deploys: PRODUCTS.flatMap((product, i) =>
        [0, 1, 2, 3].map((step) => ({
          product,
          state: step || !i ? "READY" : product === "ViewportKit" ? "ERROR" : "BUILDING",
          createdAt: new Date(now - (i * 3 + step * 29 + 0.1) * 3_600_000).toISOString(),
          url: "https://vercel.com/dashboard",
          title: ["Batch: 12 changes", "fix: keep the menu open while a template loads", "feat: run lifecycle cleanup from the database instead of GitHub", "Batch: 3 changes"][step],
          seconds: step || !i ? 190 + step * 14 : null,
        })),
      ),
      failures: PRODUCTS.map((product, i) => ({ product, date: addDays(today, -3), count: i * 2 })),
    },
    bill: {
      from: `${today.slice(0, 7)}-01`,
      to: today,
      plan: 8.67,
      usage: 21.4,
      services: [{ name: "Deployment Storage", cost: 9.1 }, { name: "ISR Writes", cost: 6.3 }, { name: "Function Storage", cost: 4.2 }, { name: "Fluid Active CPU", cost: 1.8 }],
    },
    replies: { replies: [{ id: "sample-reply", product: "PromptVar", subject: "Re: sample outreach", at: okAt }] },
    email: {
      days: daysUpTo(today, 30).map((date) => {
        const sent = around(12);
        return { date, sent, delivered: Math.max(0, sent - 1), bounced: sent ? 1 : 0, opened: Math.round(sent / 3) };
      }),
    },
    bing: { days: byDate(PRODUCTS.flatMap((product) => daysUpTo(addDays(today, -1), 60).map((date, i) => ({ date, product, clicks: 0, impressions: product === "Wishfora" && i > 20 ? 0 : around(5) })))) },
    github: { runs: PRODUCTS.map((product, i) => ({ product, name: "Uptime check", conclusion: i === 2 ? "failure" : "success", createdAt: okAt, url: "https://github.com/" })) },
    websites: {
      sites: [
        ...PRODUCTS.map((product) => ({ product, name: product, url: SITES[product].url, ok: true, status: 200, ms: around(400) })),
        { product: "All", name: "Majoolify", url: PORTFOLIO_URL, ok: true, status: 200, ms: 210 },
      ],
    },
    stores: {
      stores: EXTENSIONS.flatMap(({ product, chrome, edge, firefox }) => [
        { product, store: "Chrome" as const, version: "1.4.1", users: 7, rating: null, ratings: 0, url: `https://chromewebstore.google.com/detail/${chrome}` },
        { product, store: "Edge" as const, version: "1.4.1", users: 3, rating: null, ratings: 0, url: `https://microsoftedge.microsoft.com/addons/detail/${edge}` },
        ...(firefox ? [{ product, store: "Firefox" as const, version: "1.4.0", users: 11, rating: 4.5, ratings: 2, url: `https://addons.mozilla.org/en-US/firefox/addon/${firefox}/` }] : []),
      ]),
    },
    storeVisits: { days: byDate(EXTENSIONS.flatMap(({ product }) => daysUpTo(addDays(today, -1), 60).map((date) => ({ date, product, visitors: around(4), views: around(6) })))) },
    money: {
      currency: "USD",
      sales: daysUpTo(today, 170)
        .filter((_, i) => i % 9 === 0)
        .map((date, i) => ({ product: PRODUCTS[i % 3], date, amount: [8, 13.4, 17.2][i % 3] })),
      subscriptions: [{ product: "ViewportKit", monthly: 19 }, { product: "ViewportKit", monthly: 59 }],
    },
    launches: { launches: [{ product: "ViewportKit", name: "ViewportKit", date: addDays(today, -9), votes: 84, comments: 21, url: "https://www.producthunt.com/" }] },
    chromeReviews: { reviews: [] },
    playReviews: { reviews: [] },
  };

  const sources = Object.fromEntries(Object.entries(data).map(([id, value]): [string, SourceRecord] => [id, { data: value, okAt, triedAt: okAt, error: null }])) as Sources;
  sources.bing = { data: data.bing, okAt: new Date(now - 3 * 86_400_000).toISOString(), triedAt: okAt, error: "Bing did not accept the key" };
  return {
    sources,
    notes: [
      { id: "sample-1", title: "Answer launch comments", product: "ViewportKit", date: today },
      { id: "sample-2", title: "Database maintenance, 15:15 to 16:15", product: "All", date: addDays(today, 2) },
      { id: "sample-3", title: "Renew trader status", product: "Wishfora", date: addDays(today, 50) },
    ],
    done: [],
    submissions: [
      { id: "sample-a", product: "PromptVar", place: "Chrome", version: "1.4.2", note: "Replace the 19 translated descriptions first", state: "ready", since: addDays(today, -1) },
      { id: "sample-b", product: "PromptVar", place: "Edge", version: "1.4.2", note: null, state: "review", since: addDays(today, -2) },
      { id: "sample-c", product: "Wishfora", place: "Google Play", version: "1.0.1 (44)", note: "New screenshots", state: "review", since: addDays(today, -12) },
      { id: "sample-d", product: "ViewportKit", place: "Edge", version: "2.3.2", note: null, state: "rejected", since: addDays(today, -1) },
      { id: "sample-e", product: "PromptVar", place: "Firefox", version: "1.4.0", note: null, state: "live", since: addDays(today, -5) },
    ],
    readings: EXTENSIONS.flatMap(({ product }) => daysUpTo(today, 30).map((date, i) => ({ date, product, metric: "users:Chrome", value: Math.round(2 + i / 6) }))),
  };
}
