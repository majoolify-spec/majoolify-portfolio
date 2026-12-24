/* Turns the saved numbers into what the page shows. Pure functions, shared by server and browser. */
import { LINKS, PLACES, SITES, SOURCES, SEARCH_ACCESS, SOURCE_IDS, USAGE_BUDGET } from "./config";
import { COMMAND_CENTER_PATH } from "./owner";
import { addDays, daysBetween, daysUpTo, toDay } from "./days";
import { compareVersions, hasFailed, newestDeploys } from "./submissions";
import { PRODUCTS, type Note, type Product, type Saved, type Scope, type SourceId, type Sources, type Submission } from "./types";

// ---- Series --------------------------------------------------------------

export const MEASURES = {
  impressions: { name: "Times shown", title: "Times shown on Google", source: "search" },
  clicks: { name: "Clicks", title: "Clicks from Google", source: "search" },
  rate: { name: "Click rate", title: "Clicks per 100 times shown", source: "search" },
  position: { name: "Position", title: "Average position on Google", source: "search" },
  visitors: { name: "Visitors", title: "Visitors", source: "people" },
  joined: { name: "New people", title: "New people", source: "people" },
  uses: { name: "Real use", title: "Cards sent, prompts run, screenshots taken", source: "people" },
} as const satisfies Record<string, { name: string; title: string; source: SourceId }>;
export type Measure = keyof typeof MEASURES;
export type Point = { date: string; value: number | null };
export type Series = { product: Product; points: Point[] };

/** An average over the span, not a sum. */
export const isAverage = (measure: Measure) => measure === "rate" || measure === "position";
/** One quiet day says little about these, so in a chart each day stands for the week that ends on it. */
export const isWeekly = (measure: Measure) => isAverage(measure) || measure === "joined" || measure === "uses";
/** Position 1 is the top of Google: lower is better. */
export const lowerIsBetter = (measure: Measure) => measure === "position";

export const lastSearchDay = (sources: Sources) => sources.search?.data?.days.at(-1)?.date ?? null;

/** The newest full day a measure can be judged on. Today is never over, so it is left out. */
export function lastDay(sources: Sources, measure: Measure, today: string): string | null {
  if (MEASURES[measure].source === "search") return lastSearchDay(sources);
  return sources.people?.data ? addDays(today, -1) : null;
}

/** The measure over a span: a sum, or for rates and positions one figure weighed by how often the site was shown. */
export function total(sources: Sources, measure: Measure, products: readonly Product[], from: string, to: string): number | null {
  if (MEASURES[measure].source === "search") {
    const days = sources.search?.data?.days.filter((day) => products.includes(day.product) && day.date >= from && day.date <= to);
    if (!days?.length) return null;
    const clicks = sum(days.map((day) => day.clicks));
    const shown = sum(days.map((day) => day.impressions));
    if (measure === "impressions") return shown;
    if (measure === "clicks") return clicks;
    if (!shown) return null;
    return measure === "rate" ? clicks / shown : sum(days.map((day) => (day.position ?? 0) * day.impressions)) / shown;
  }
  const key = measure as "visitors" | "joined" | "uses";
  const lists = (sources.people?.data?.products ?? [])
    .filter((item) => products.includes(item.product))
    .map((item) => item[key])
    .filter((list) => list !== null);
  if (!lists.length) return null;
  return sum(lists.flat().map((day) => (day.date >= from && day.date <= to ? day.count : 0)));
}

export function series(sources: Sources, measure: Measure, products: readonly Product[], last: string, days: number): Series[] {
  return products
    .map((product) => ({
      product,
      points: daysUpTo(last, days).map((date) => ({ date, value: total(sources, measure, [product], isWeekly(measure) ? addDays(date, -6) : date, date) })),
    }))
    .filter((line) => line.points.some((point) => point.value !== null));
}

export type Comparison = { now: number | null; before: number | null };

/** A span of days against the same number of days before it. "before" stays empty when the source does not go back that far. */
export function compare(sources: Sources, measure: Measure, products: readonly Product[], last: string | null, days: number): Comparison {
  if (!last) return { now: null, before: null };
  const start = addDays(last, 1 - days);
  const now = total(sources, measure, products, start, last);
  if (measure === "visitors") {
    // The log of visits is young: comparing with days before it began would always look like growth.
    const first = (sources.people?.data?.products ?? []).filter((item) => products.includes(item.product) && item.visitors).map((item) => item.visitors![0]?.date ?? last);
    // Before its first full day the log knows nothing, which is not the same as nobody came.
    if (!first.length || first.every((date) => date > last)) return { now: null, before: null };
    if (first.some((date) => date > addDays(start, -days))) return { now, before: null };
  }
  return { now, before: total(sources, measure, products, addDays(start, -days), addDays(start, -1)) };
}

/** The first day any of these products counted its visitors. */
export const countedSince = (sources: Sources, products: readonly Product[]) =>
  (sources.people?.data?.products ?? []).flatMap((item) => (products.includes(item.product) && item.visitors?.[0] ? [item.visitors[0].date] : [])).sort()[0] ?? null;

// ---- Alerts --------------------------------------------------------------

export type Level = "now" | "week" | "watch";
export type Alert = { id: string; level: Level; product: Scope; icon: string; title: string; detail: string; button?: string; link?: string; note?: true };
export type Win = { product: Scope; title: string; detail: string };

export const SOURCE_ICONS: Record<SourceId, string> = {
  search: "googlesearchconsole.svg",
  people: "supabase.svg",
  vercel: "vercel.svg",
  bill: "vercel.svg",
  replies: "brevo.svg",
  email: "brevo.svg",
  bing: "microsoftbing.svg",
  github: "github.svg",
  websites: "majoolify.svg",
  stores: "googlechrome.svg",
  storeVisits: "googleanalytics.svg",
  money: "paddle.svg",
  launches: "producthunt.svg",
  chromeReviews: "googlechrome.svg",
  playReviews: "googleplay.svg",
};
/** The page where a silent source can be looked at. */
const SOURCE_LINKS: Partial<Record<SourceId, string>> = {
  search: "Search Console: Wishfora",
  people: "Supabase",
  vercel: "Vercel",
  bill: "Vercel",
  replies: "Brevo",
  email: "Brevo",
  bing: "Bing Webmaster Tools",
  github: "GitHub",
  storeVisits: "Google Analytics",
  money: "Paddle",
  launches: "Product Hunt",
  chromeReviews: "Chrome Web Store",
  playReviews: "Google Play Console",
};

const link = (name: string) => LINKS.find((item) => item.name === name)?.url;
function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}
const whole = (value: number) => Math.round(value).toLocaleString("en-US");
const count = (value: number, one: string, many = `${one}s`) => `${whole(value)} ${Math.round(value) === 1 ? one : many}`;
const money = (value: number) => `$${value.toFixed(2)}`;

const BROKEN_RUNS = ["failure", "timed_out", "startup_failure"];

/** Monday of the week: a ticked alert stays quiet for that week, then returns if the problem is still there. */
export const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export function findAlerts(saved: Saved, today: string, now: number): Alert[] {
  const { sources } = saved;
  const week = weekOf(today);
  const alerts: Alert[] = [];
  const add = (key: string, alert: Omit<Alert, "id">) => alerts.push({ id: `${key}:${alert.product}:${week}`, ...alert });

  // One line per reply, until it is ticked. The id is not tied to the week, so a tick stays.
  for (const reply of sources.replies?.data?.replies ?? []) {
    if (now - Date.parse(reply.at) > 7 * 86_400_000) continue;
    alerts.push({
      id: `reply:${reply.id}`.slice(0, 200),
      level: "now",
      product: reply.product,
      icon: "brevo.svg",
      title: `A prospect replied about ${reply.product}`,
      detail: `“${reply.subject}”. Answer it in Gmail, then tick this.`,
      button: "Open Gmail",
      link: `https://mail.google.com/mail/#search/${encodeURIComponent(`in:anywhere subject:("${reply.subject.replace(/"/g, "")}")`)}`,
    });
  }

  for (const site of sources.websites?.data?.sites ?? []) {
    if (site.ok) continue;
    add(`down-${site.name}`, {
      level: "now",
      product: site.product,
      icon: "vercel.svg",
      title: `${site.name} does not open`,
      detail: site.status ? `The site answered with error ${site.status} twice in a row.` : "The site did not answer twice in a row.",
      button: "Open the site",
      link: site.url,
    });
  }

  for (const deploy of newestDeploys(sources.vercel?.data).filter(hasFailed)) {
    add("deploy", {
      level: "now",
      product: deploy.product,
      icon: "vercel.svg",
      title: `The last ${deploy.product === "All" ? "Majoolify" : deploy.product} deploy failed`,
      detail: "Visitors still see the version before it. The log says where it stopped.",
      button: "Open the log",
      link: deploy.url || link("Vercel"),
    });
  }

  for (const item of saved.submissions) {
    const place = PLACES[item.place];
    const what = `${item.product === "All" ? "" : `${item.product} `}${item.version}`;
    const days = daysBetween(item.since, today);
    const base = { product: item.product, icon: place.icon, button: "Open the dashboard", link: place.url };
    const note = item.note ? `${item.note}. ` : "";
    if (item.state === "rejected") add(`rejected-${item.id}`, { ...base, level: "now", title: `${place.name} refused ${what}`, detail: `${note}The reason is in its dashboard. Fix it and send it again.` });
    if (item.state === "ready") add(`ready-${item.id}`, { ...base, level: "week", title: `Send ${what} to ${place.name}`, detail: `${note}It is ready and waits for you.` });
    if (item.state === "review" && days > place.days) add(`slow-${item.id}`, { ...base, level: "week", title: `${what} is still in review at ${place.name}`, detail: `Sent ${days} days ago. ${place.days} days is usually the longest. Look for a message there.` });
  }

  for (const product of PRODUCTS) {
    const recent = sum((sources.vercel?.data?.failures ?? []).filter((row) => row.product === product && row.date >= addDays(today, -1)).map((row) => row.count));
    if (recent >= 20) {
      add("failures", {
        level: "now",
        product,
        icon: "vercel.svg",
        title: `${product} failed ${whole(recent)} times since yesterday`,
        detail: "These are pages or requests that broke on your side, not on the visitor’s.",
        button: "Open Vercel",
        link: link("Vercel"),
      });
    }
  }

  const bill = sources.bill?.data;
  if (bill && bill.usage >= USAGE_BUDGET * 0.8) {
    const over = bill.usage >= USAGE_BUDGET;
    add(over ? "bill-over" : "bill-near", {
      level: over ? "now" : "week",
      product: "All",
      icon: "vercel.svg",
      title: `Vercel usage is ${over ? "over" : "close to"} your ${money(USAGE_BUDGET)} limit`,
      detail: `It is ${money(bill.usage)} since the 1st. The largest part is ${bill.services[0]?.name ?? "unknown"}.`,
      button: "Open Vercel",
      link: link("Vercel"),
    });
  }

  const last = lastSearchDay(sources);
  for (const product of PRODUCTS) {
    const google = { product, icon: "googlesearchconsole.svg", button: "Open Search Console", link: link(`Search Console: ${product}`) };
    const shown = compare(sources, "impressions", [product], last, 28);
    const clicks = compare(sources, "clicks", [product], last, 28);
    if (last && (shown.before ?? 0) >= 280 && total(sources, "impressions", [product], addDays(last, -2), last) === 0) {
      add("gone", { ...google, level: "now", title: `${product} has not shown up on Google for 3 days`, detail: "Check that the site is open to Google and that no page was blocked by mistake." });
    } else if (shown.now !== null && shown.before !== null && shown.before >= 100 && shown.now <= (shown.before * 2) / 3) {
      add("shown", { ...google, level: "week", title: `${product} is shown less on Google`, detail: `${count(shown.now, "time")} in 28 days, ${whole(shown.before)} in the 28 days before.` });
    } else if (clicks.now !== null && clicks.before !== null && clicks.before >= 20 && clicks.now <= (clicks.before * 2) / 3) {
      add("clicks", { ...google, level: "week", title: `${product} gets fewer clicks from Google`, detail: `${count(clicks.now, "click")} in 28 days, ${whole(clicks.before)} in the 28 days before.` });
    }

    const broken = sum((sources.search?.data?.sitemaps ?? []).filter((map) => map.product === product).map((map) => map.errors));
    if (broken) add("sitemap", { ...google, level: "week", title: `Google found ${count(broken, "error")} in the ${product} sitemap`, detail: "The sitemap is the list of pages you ask Google to read." });

    const bing = (sources.bing?.data?.days ?? []).filter((day) => day.product === product);
    const bingLast = sources.bing?.data?.days.at(-1)?.date;
    if (bingLast && sum(bing.map((day) => day.impressions)) > 0 && !sum(bing.filter((day) => day.date > addDays(bingLast, -28)).map((day) => day.impressions))) {
      add("bing", { level: "week", product, icon: "microsoftbing.svg", title: `${product} is no longer shown on Bing`, detail: "It was shown before, but not once in the last 28 days.", button: "Open Bing", link: link("Bing Webmaster Tools") });
    }

    const joined = compare(sources, "joined", [product], addDays(today, -1), 7);
    if (joined.now === 0 && (joined.before ?? 0) >= 3) {
      add("joined", {
        level: "week",
        product,
        icon: `${product.toLowerCase()}.webp`,
        title: `Nobody new joined ${product} in 7 days`,
        detail: `${count(joined.before!, "person", "people")} joined in the 7 days before. Try joining yourself to check that it works.`,
        button: "Open the site",
        link: SITES[product].url,
      });
    }

    const listed = (sources.stores?.data?.stores ?? []).flatMap((row) => (row.product === product && row.version ? [{ ...row, version: row.version }] : []));
    const newest = listed.map((row) => row.version).sort(compareVersions).at(-1);
    for (const row of listed) {
      // A version that is already on its way has its own line.
      if (!newest || compareVersions(row.version, newest) >= 0 || saved.submissions.some((item) => isOnItsWay(item, row))) continue;
      add(`behind-${row.store}`, {
        level: "watch",
        product,
        icon: PLACES[row.store].icon,
        title: `${PLACES[row.store].name} has an older ${product}`,
        detail: `It has ${row.version}, the newest is ${newest}.`,
        button: "Open the dashboard",
        link: PLACES[row.store].url,
      });
    }
  }

  const mail = (sources.email?.data?.days ?? []).filter((day) => day.date > addDays(today, -7));
  const bounced = sum(mail.map((day) => day.bounced));
  if (bounced >= 3 && bounced > sum(mail.map((day) => day.sent)) * 0.05) {
    add("bounced", { level: "week", product: "All", icon: "brevo.svg", title: `${whole(bounced)} emails did not arrive this week`, detail: "Too many of these and mail services start to treat you as spam.", button: "Open Brevo", link: link("Brevo") });
  }

  const failed = (sources.github?.data?.runs ?? []).filter((run) => BROKEN_RUNS.includes(run.conclusion));
  const projects = [...new Set(failed.map((run) => run.product))];
  if (failed.length) {
    const names = (product: Scope) => failed.filter((run) => run.product === product).map((run) => run.name).join(", ");
    const one = failed.length === 1;
    // Failures in several projects at once have one cause and need one look, not one line each.
    add("github", {
      level: "week",
      product: projects.length === 1 ? projects[0] : "All",
      icon: "github.svg",
      title: one ? `The automation “${failed[0].name}” fails` : `${failed.length} automations fail${projects.length > 1 ? ` in ${projects.length} projects` : ""}`,
      detail: one
        ? "Its newest run on the main branch did not pass."
        : projects.length > 1
          ? `${projects.map((product) => `${product === "All" ? "Majoolify" : product}: ${names(product)}`).join(". ")}. When projects stop together, GitHub is often out of free minutes or waiting for a payment.`
          : `${names(projects[0])}.`,
      button: "Open GitHub",
      link: failed[0].url,
    });
  }

  for (const id of SOURCE_IDS) {
    const record = sources[id];
    // One missed read is normal. A source that never answered, or not for a day, is not.
    if (!record?.error || (record.okAt && now - Date.parse(record.okAt) < 86_400_000)) continue;
    add(`source-${id}`, { level: "week", product: "All", icon: SOURCE_ICONS[id], title: `No new numbers from ${SOURCES[id].name}`, detail: `${record.error}.`, ...(record.error === SEARCH_ACCESS ? { button: "Connect", link: `${COMMAND_CENTER_PATH}?tab=search` } : { button: "Open it", link: link(SOURCE_LINKS[id] ?? "") }) });
  }

  for (const note of saved.notes) {
    const days = note.date ? daysBetween(today, note.date) : null;
    // A dated reminder waits under "Coming up" until a week before its day.
    if (days !== null && days > 7) continue;
    alerts.push({ id: `note:${note.id}`, note: true, level: days !== null && days <= 0 ? "now" : "week", product: note.product, icon: "note", title: note.title, detail: noteTiming(days) });
  }
  return alerts;
}

const isOnItsWay = (item: Submission, row: { product: Scope; store: string; version: string }) =>
  item.product === row.product && item.place === row.store && item.state !== "live" && compareVersions(item.version, row.version) > 0;

function noteTiming(days: number | null) {
  if (days === null) return "Your own reminder.";
  if (days < -1) return `Was due ${-days} days ago.`;
  return { "-1": "Was due yesterday.", "0": "Today.", "1": "Tomorrow." }[String(days)] ?? `In ${days} days.`;
}

export type Check = { state: "ok" | "warn" | "bad"; text: string };

/** What runs behind the sites, worst first. A source without an answer is left out: it says nothing about health. */
export function checkSystems({ sources }: Saved, today: string, concerns: (item: { product: Scope }) => boolean): Check[] {
  const checks: Check[] = [];
  const runs = sources.github?.data?.runs.filter(concerns);
  if (runs) {
    const failed = runs.filter((run) => BROKEN_RUNS.includes(run.conclusion)).length;
    checks.push(failed ? { state: "warn", text: `${count(failed, "automation")} ${failed === 1 ? "fails" : "fail"}` } : { state: "ok", text: "Automations work" });
  }
  const failures = sources.vercel?.data?.failures;
  if (failures) {
    const broken = sum(failures.filter(concerns).map((row) => row.count));
    // A handful of broken requests in a week is normal for any site.
    checks.push({ state: broken >= 50 ? "bad" : broken >= 10 ? "warn" : "ok", text: `${count(broken, "broken request")} this week` });
  }
  const mail = sources.email?.data?.days.filter((day) => day.date > addDays(today, -7));
  if (mail) {
    const bounced = sum(mail.map((day) => day.bounced));
    checks.push({ state: bounced >= 3 ? "warn" : "ok", text: `${count(bounced, "email")} did not arrive` });
  }
  const usage = sources.bill?.data?.usage;
  if (usage !== undefined) checks.push({ state: usage >= USAGE_BUDGET ? "bad" : usage >= USAGE_BUDGET * 0.8 ? "warn" : "ok", text: `Vercel usage is ${money(usage)} of ${money(USAGE_BUDGET)}` });
  const order = { bad: 0, warn: 1, ok: 2 };
  return checks.sort((a, b) => order[a.state] - order[b.state]);
}

export function findWins(saved: Saved, today: string): Win[] {
  const { sources } = saved;
  const wins: Win[] = [];
  const last = lastSearchDay(sources);
  const grew = ({ now, before }: Comparison, least: number) => now !== null && before !== null && now >= least && now >= before * 1.2;
  for (const product of PRODUCTS) {
    const sales = (sources.money?.data?.sales ?? []).filter((sale) => sale.product === product && sale.date > addDays(today, -30));
    if (sales.length) wins.push({ product, title: `${count(sales.length, "sale")} in 30 days`, detail: `${money(sum(sales.map((sale) => sale.amount)))} left after tax and fees.` });
    const joined = compare(sources, "joined", [product], addDays(today, -1), 28);
    if (grew(joined, 3)) wins.push({ product, title: `${whole(joined.now!)} new people in 28 days`, detail: `${whole(joined.before!)} in the 28 days before.` });
    const clicks = compare(sources, "clicks", [product], last, 28);
    const shown = compare(sources, "impressions", [product], last, 28);
    if (grew(clicks, 5)) wins.push({ product, title: "More clicks from Google", detail: `${whole(clicks.now!)} clicks in 28 days, ${whole(clicks.before!)} before.` });
    else if (grew(shown, 100)) wins.push({ product, title: "Shown more on Google", detail: `${whole(shown.now!)} times in 28 days, ${whole(shown.before!)} before.` });
  }
  return wins;
}

// ---- Money and dates -----------------------------------------------------

export const salesBetween = (sources: Sources, products: readonly Product[], from: string, to: string) =>
  sources.money?.data ? sum(sources.money.data.sales.filter((sale) => products.includes(sale.product) && sale.date >= from && sale.date <= to).map((sale) => sale.amount)) : null;

export const monthlyIncome = (sources: Sources, products: readonly Product[]) =>
  sources.money?.data ? sum(sources.money.data.subscriptions.filter((item) => products.includes(item.product)).map((item) => item.monthly)) : null;

/** The last `months` calendar months, oldest first, as YYYY-MM. */
export function monthsUpTo(today: string, months: number) {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: months }, (_, i) => toDay(Date.UTC(year, month - months + i, 1)).slice(0, 7));
}

export const upcoming = (notes: Note[], today: string) => notes.filter((note) => note.date && note.date >= today).sort((a, b) => a.date!.localeCompare(b.date!));
