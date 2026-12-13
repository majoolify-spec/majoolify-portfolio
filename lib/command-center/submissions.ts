/* Follows what was sent to the stores. Pure functions, shared by server and browser. */
import { daysBetween } from "./days";
import { PRODUCTS, type Deploy, type Place, type Scope, type Sources, type Submission, type SubmissionState, type VercelData } from "./types";

/** Positive when `a` is newer. Compares number by number, so 1.10 comes after 1.9 and "1.0.1 (44)" after "1.0.1 (43)". */
export function compareVersions(a: string, b: string) {
  const parts = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
  const [left, right] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const step = (left[i] ?? 0) - (right[i] ?? 0);
    if (step) return step;
  }
  return 0;
}

/** Google Play goes by the build number in brackets. The name before it can stay the same or be missing. */
const compareAt = (place: Place, a: string, b: string) => {
  const key = (text: string) => (place === "Google Play" ? (text.match(/\d+/g)?.at(-1) ?? "") : text);
  return compareVersions(key(a), key(b));
};
const isVersion = (text: string) => /^\d/.test(text);
/** Finished submissions are worth seeing for a while, not forever. */
const KEEP_DAYS = 60;

/** Moves each submission on by what the stores say now, and adds the ones the owner did not write down. */
export function settle(items: Submission[], sources: Sources, today: string): Submission[] {
  const reviews = [sources.chromeReviews, sources.playReviews].flatMap((record) => record?.data?.reviews ?? []);
  const at = (item: { product: Scope; place: Place }) => (other: { product: Scope; place: Place }) => other.product === item.product && other.place === item.place;
  const to = (item: Submission, state: SubmissionState) => (item.state === state ? item : { ...item, state, since: today });

  const moved = items.map((item) => {
    if (item.state === "live" || !isVersion(item.version)) return item;
    const live = [
      ...(sources.stores?.data?.stores ?? []).map((row) => ({ product: row.product, place: row.store as Place, version: row.version })),
      ...reviews.filter((review) => review.state === "live"),
    ].filter(at(item));
    if (live.some((row) => row.version && compareAt(item.place, row.version, item.version) >= 0)) return to(item, "live");
    const review = reviews.filter(at(item)).find((row) => row.state !== "live" && compareAt(item.place, row.version, item.version) === 0);
    return review ? to(item, review.state) : item;
  });
  const found = reviews
    .filter((review) => review.state !== "live" && !moved.filter(at(review)).some((item) => compareAt(item.place, item.version, review.version) === 0))
    .map((review) => ({ id: `found:${review.place}:${review.product}:${review.version}`, ...review, note: null, since: today }));
  return [...moved, ...found].filter((item) => item.state !== "live" || daysBetween(item.since, today) <= KEEP_DAYS);
}

const ORDER: Record<SubmissionState, number> = { rejected: 0, ready: 1, review: 2, live: 3 };
/** What needs the owner first, then what waits for a store, then the newest finished ones. */
export const sortSubmissions = (items: Submission[]) => [...items].sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.since.localeCompare(a.since));

// ---- Deploys -------------------------------------------------------------

const RUNNING = ["BUILDING", "QUEUED", "INITIALIZING"];
export const isRunning = (deploy: Deploy) => RUNNING.includes(deploy.state);
export const hasFailed = (deploy: Deploy) => deploy.state === "ERROR" || deploy.state === "BLOCKED";

export const deploysOf = (data: VercelData | null | undefined, product: Scope) => (data?.deploys ?? []).filter((deploy) => deploy.product === product).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
/** The newest deploy of each site: an older failure that was fixed since is no longer news. */
export const newestDeploys = (data: VercelData | null | undefined) => ([...PRODUCTS, "All"] as Scope[]).flatMap((product) => deploysOf(data, product).slice(0, 1));
export const isBuilding = (data: VercelData | null | undefined) => newestDeploys(data).some(isRunning);
