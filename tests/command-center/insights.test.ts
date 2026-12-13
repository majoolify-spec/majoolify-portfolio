import { describe, expect, test } from "vitest";
import { addDays, daysUpTo, localToday } from "../../lib/command-center/days";
import { compare, findAlerts, findWins, monthsUpTo, series, total, weekOf } from "../../lib/command-center/insights";
import { dailyReadings, isDue } from "../../lib/command-center/refresh";
import { niceTicks } from "../../lib/command-center/scale";
import { EMPTY_SAVED, type ProductTotals, type Saved, type SearchDay, type SourceRecord, type Sources } from "../../lib/command-center/types";

const TODAY = "2026-12-13"; // a Sunday
const NOW = Date.parse(`${TODAY}T09:00:00Z`);
const good = <T>(data: T): SourceRecord<T> => ({ data, okAt: new Date(NOW).toISOString(), triedAt: new Date(NOW).toISOString(), error: null });
const saved = (sources: Sources, more: Partial<Saved> = {}): Saved => ({ ...EMPTY_SAVED, sources, ...more });
const alerts = (data: Saved) => findAlerts(data, TODAY, NOW);

/** 56 days of search: the first 28 with `before` views a day, the last 28 with `after`. */
const search = (before: number, after: number): Sources["search"] => {
  const days: SearchDay[] = daysUpTo("2026-12-11", 56).map((date, i) => ({ date, product: "Wishfora", impressions: i < 28 ? before : after, clicks: 0, position: 10 }));
  return good({ days, terms: [], pages: [], sitemaps: [] });
};
const people = (more: Partial<ProductTotals>): Sources["people"] =>
  good({ products: [{ product: "Wishfora", people: 0, active7: 0, active30: 0, returned: 0, used: 0, paid: 0, joined: [], uses: [], visitors: null, sources: [], ...more }] });

describe("numbers", () => {
  test("a position is weighed by how often the site was shown, and quiet days do not count", () => {
    const day = (date: string, impressions: number, position: number | null): SearchDay => ({ date, product: "Wishfora", impressions, clicks: impressions / 10, position });
    const sources: Sources = { search: good({ days: [day("2026-12-01", 90, 10), day("2026-12-02", 10, 50), day("2026-12-03", 0, null)], terms: [], pages: [], sitemaps: [] }) };
    expect(total(sources, "position", ["Wishfora"], "2026-12-01", "2026-12-03")).toBe(14);
    expect(total(sources, "rate", ["Wishfora"], "2026-12-01", "2026-12-03")).toBe(0.1);
    expect(total(sources, "position", ["Wishfora"], "2026-12-03", "2026-12-03")).toBeNull();
  });

  test("a missing source is empty, not zero", () => {
    expect(total({}, "clicks", ["Wishfora"], TODAY, TODAY)).toBeNull();
    expect(total({ people: people({}) }, "visitors", ["Wishfora"], TODAY, TODAY)).toBeNull();
    expect(total({ people: people({}) }, "joined", ["Wishfora"], TODAY, TODAY)).toBe(0);
  });

  test("compares 28 days with the 28 before", () => {
    expect(compare({ search: search(10, 15) }, "impressions", ["Wishfora"], "2026-12-11", 28)).toEqual({ now: 420, before: 280 });
  });

  test("does not compare visitors with a time before they were counted", () => {
    const visits = (from: number) => ({ people: people({ visitors: [{ date: addDays(TODAY, -from), count: 4 }, { date: addDays(TODAY, -1), count: 5 }] }) });
    expect(compare(visits(10), "visitors", ["Wishfora"], addDays(TODAY, -1), 7)).toEqual({ now: 5, before: null });
    // The log began today: nobody was counted yet, which is not zero visitors.
    expect(compare({ people: people({ visitors: [{ date: TODAY, count: 4 }] }) }, "visitors", ["Wishfora"], addDays(TODAY, -1), 7)).toEqual({ now: null, before: null });
    expect(compare(visits(14), "visitors", ["Wishfora"], addDays(TODAY, -1), 7)).toEqual({ now: 5, before: 4 });
  });

  test("draws new people as a running week", () => {
    const sources = { people: people({ joined: [{ date: "2026-12-05", count: 2 }, { date: "2026-12-10", count: 1 }] }) };
    expect(series(sources, "joined", ["Wishfora"], "2026-12-12", 3)[0].points.map((point) => point.value)).toEqual([3, 3, 1]);
  });
});

describe("alerts", () => {
  test("nothing to say without data", () => expect(alerts(saved({}))).toEqual([]));

  test("a third fewer views is worth a look, a tenth is not", () => {
    expect(alerts(saved({ search: search(30, 19) }))).toMatchObject([{ level: "week", title: "Wishfora is shown less on Google" }]);
    expect(alerts(saved({ search: search(30, 27) }))).toEqual([]);
    expect(alerts(saved({ search: search(30, 0) }))).toMatchObject([{ level: "now", title: "Wishfora has not shown up on Google for 3 days" }]);
  });

  test("a site that is down and a failed deploy come first", () => {
    const found = alerts(saved({
      websites: good({ sites: [{ product: "PromptVar", name: "PromptVar", url: "https://promptvar.com", ok: false, status: 503, ms: 1 }] }),
      vercel: good({ deploys: [{ product: "All", state: "ERROR", createdAt: "", url: "" }, { product: "Wishfora", state: "READY", createdAt: "", url: "" }], failures: null }),
    }));
    expect(found.map((alert) => [alert.level, alert.title])).toEqual([["now", "PromptVar does not open"], ["now", "The last Majoolify deploy failed"]]);
  });

  test("the bill warns before and after the limit", () => {
    const bill = (usage: number) => alerts(saved({ bill: good({ from: "", to: "", plan: 20, usage, services: [] }) })).map((alert) => alert.level);
    expect([bill(10), bill(20), bill(25)]).toEqual([[], ["week"], ["now"]]);
  });

  test("a source is reported when it never answered, or not for a day", () => {
    const silent = (hours: number | null): Sources => ({ email: { data: null, okAt: hours === null ? null : new Date(NOW - hours * 3_600_000).toISOString(), triedAt: new Date(NOW).toISOString(), error: "Brevo did not accept the key" } });
    expect(alerts(saved(silent(null)))).toMatchObject([{ title: "No new numbers from Brevo", detail: "Brevo did not accept the key." }]);
    expect(alerts(saved(silent(2)))).toEqual([]);
    expect(alerts(saved(silent(30)))).toHaveLength(1);
  });

  test("reminders move up as their day comes", () => {
    const note = (days: number | null) => alerts(saved({}, { notes: [{ id: "n", title: "Launch", product: "All", date: days === null ? null : addDays(TODAY, days) }] })).map((alert) => [alert.level, alert.detail]);
    expect([note(20), note(1), note(0), note(-3), note(null)]).toEqual([[], [["week", "Tomorrow."]], [["now", "Today."]], [["now", "Was due 3 days ago."]], [["week", "Your own reminder."]]]);
  });

  test("a ticked problem returns the next Monday", () => {
    const data = saved({ search: search(30, 19) });
    const id = (today: string) => findAlerts(data, today, NOW)[0].id;
    expect(id("2026-12-07")).toBe(id(TODAY));
    expect(id("2026-12-14")).not.toBe(id(TODAY));
    expect(weekOf("2026-12-14")).toBe("2026-12-14");
  });
});

test("good news", () => {
  const money = good({ currency: "USD", sales: [{ product: "Wishfora" as const, date: TODAY, amount: 8.2 }], subscriptions: [] });
  expect(findWins(saved({ search: search(10, 15), money }), TODAY).map((win) => win.title)).toEqual(["1 sale in 30 days", "Shown more on Google"]);
});

describe("refreshing", () => {
  const record = (minutes: number, error: string | null = null): SourceRecord => ({ data: null, okAt: null, triedAt: new Date(NOW - minutes * 60_000).toISOString(), error });
  test("reads what is old, retries failures sooner, and spares the bill", () => {
    expect(isDue("search", undefined, NOW)).toBe(true);
    expect(isDue("search", record(60), NOW)).toBe(false);
    expect(isDue("search", record(181), NOW)).toBe(true);
    expect(isDue("search", record(20, "failed"), NOW)).toBe(true);
    expect(isDue("search", record(2), NOW, true)).toBe(true);
    expect(isDue("bill", record(30), NOW, true)).toBe(false);
  });
  test("keeps store users once a day", () => {
    const store = { product: "PromptVar", store: "Chrome", version: "1", rating: null, ratings: 0, url: "" };
    expect(dailyReadings("stores", { stores: [{ ...store, users: 4 }, { ...store, store: "Edge", users: null }] }, TODAY)).toEqual([{ date: TODAY, product: "PromptVar", metric: "users:Chrome", value: 4 }]);
  });
});

test("days, months and axis steps", () => {
  expect(daysUpTo("2026-03-01", 2)).toEqual(["2026-02-28", "2026-03-01"]);
  expect(monthsUpTo("2027-01-15", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  expect(localToday(new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-14");
  expect(niceTicks(451)).toEqual([0, 200, 400, 600]);
  expect(niceTicks(0.031)).toEqual([0, 0.01, 0.02, 0.03, 0.04]);
  expect(niceTicks(1)).toEqual([0, 1]);
  expect(niceTicks(0)).toEqual([0, 1]);
});
