import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { findAlerts } from "../../lib/command-center/insights";
import { isDue } from "../../lib/command-center/refresh";
import { readChromeReviews, readPlayReviews } from "../../lib/command-center/sources/reviews";
import { readStores } from "../../lib/command-center/sources/stores";
import { deployTitle } from "../../lib/command-center/sources/vercel";
import { compareVersions, newestDeploys, settle, sortSubmissions } from "../../lib/command-center/submissions";
import { EMPTY_SAVED, type Deploy, type ReviewData, type SourceRecord, type Sources, type StoreRow, type Submission } from "../../lib/command-center/types";

const TODAY = "2026-12-13";
const NOW = Date.parse(`${TODAY}T09:00:00Z`);
const good = <T>(data: T): SourceRecord<T> => ({ data, okAt: new Date(NOW).toISOString(), triedAt: new Date(NOW).toISOString(), error: null });
const item = (more: Partial<Submission> = {}): Submission => ({ id: "a", product: "PromptVar", place: "Edge", version: "1.4.3", note: null, state: "review", since: "2026-12-10", ...more });
const stores = (...rows: Partial<StoreRow>[]): Sources => ({ stores: good({ stores: rows.map((row) => ({ product: "PromptVar", store: "Edge", version: "1.4.3", users: 0, rating: null, ratings: 0, url: "", ...row }) as StoreRow) }) });
const play = (...reviews: ReviewData["reviews"]): Sources => ({ playReviews: good({ reviews }) });

test("versions compare number by number", () => {
  expect(compareVersions("1.10.0", "1.9.9")).toBeGreaterThan(0);
  expect(compareVersions("1.4", "1.4.0")).toBe(0);
  expect(compareVersions("1.0.1 (43)", "1.0.1 (44)")).toBeLessThan(0);
});

describe("submissions move on by themselves", () => {
  test("live once the same store shows that version or a newer one", () => {
    expect(settle([item()], stores({}), TODAY)).toMatchObject([{ state: "live", since: TODAY }]);
    expect(settle([item()], stores({ version: "1.5.0" }), TODAY)[0].state).toBe("live");
    expect(settle([item()], stores({ version: "1.4.1" }), TODAY)).toEqual([item()]);
    expect(settle([item()], stores({ store: "Chrome" }), TODAY)).toEqual([item()]);
    expect(settle([item({ product: "ViewportKit" })], stores({}), TODAY)[0].state).toBe("review");
  });

  test("words instead of a version are left to the owner", () => {
    expect(settle([item({ version: "New description" })], stores({}), TODAY)[0].state).toBe("review");
  });

  test("Google Play goes by the build number, also when the name is missing", () => {
    const mine = item({ product: "Wishfora", place: "Google Play", version: "1.0.1 (44)" });
    const review = { product: "Wishfora", place: "Google Play" } as const;
    expect(settle([mine], play({ ...review, version: "43", state: "live" }, { ...review, version: "1.0.1 (44)", state: "review" }), TODAY)).toEqual([mine]);
    expect(settle([mine], play({ ...review, version: "44", state: "rejected" }), TODAY)).toMatchObject([{ state: "rejected", since: TODAY }]);
    expect(settle([mine], play({ ...review, version: "45", state: "live" }), TODAY)[0].state).toBe("live");
  });

  test("a review nobody wrote down is added once", () => {
    const sources = play({ product: "Wishfora", place: "Google Play", version: "1.0.1 (45)", state: "review" });
    const first = settle([], sources, TODAY);
    expect(first).toMatchObject([{ product: "Wishfora", version: "1.0.1 (45)", state: "review", since: TODAY }]);
    expect(settle(first, sources, "2026-12-14")).toEqual(first);
  });

  test("finished ones are dropped after a while", () => {
    expect(settle([item({ state: "live", since: "2026-09-01" }), item({ since: "2026-09-01" })], {}, TODAY).map((one) => one.state)).toEqual(["review"]);
  });
});

test("what needs the owner comes first", () => {
  const list = sortSubmissions([item({ state: "live" }), item({ state: "review" }), item({ state: "rejected" }), item({ state: "ready" })]);
  expect(list.map((one) => one.state)).toEqual(["rejected", "ready", "review", "live"]);
});

describe("to do", () => {
  const alerts = (submissions: Submission[], sources: Sources = {}) => findAlerts({ ...EMPTY_SAVED, submissions, sources }, TODAY, NOW).map((alert) => [alert.level, alert.title]);

  test("refused, ready and slow submissions are named, normal waiting is not", () => {
    expect(alerts([item({ state: "rejected" })])).toEqual([["now", "Edge Add-ons refused PromptVar 1.4.3"]]);
    expect(alerts([item({ state: "ready" })])).toEqual([["week", "Send PromptVar 1.4.3 to Edge Add-ons"]]);
    expect(alerts([item()])).toEqual([]);
    expect(alerts([item({ since: "2026-12-01" })])).toEqual([["week", "PromptVar 1.4.3 is still in review at Edge Add-ons"]]);
  });

  test("an older store version is mentioned unless the new one is on its way", () => {
    const sources = stores({ version: "1.4.1" }, { store: "Firefox" });
    expect(alerts([], sources)).toEqual([["watch", "Edge Add-ons has an older PromptVar"]]);
    expect(alerts([item()], sources)).toEqual([]);
  });

  test("automations that fail in several projects are one line", () => {
    const run = (product: "Wishfora" | "PromptVar", name: string) => ({ product, name, conclusion: "failure", createdAt: "", url: "" });
    expect(alerts([], { github: good({ runs: [run("Wishfora", "Deploy"), run("Wishfora", "Cleanup"), run("PromptVar", "Deploy")] }) })).toEqual([["week", "3 automations fail in 2 projects"]]);
    expect(alerts([], { github: good({ runs: [run("Wishfora", "Deploy")] }) })).toEqual([["week", "The automation “Deploy” fails"]]);
  });
});

describe("deploys", () => {
  const deploy = (state: string, hour: number): Deploy => ({ product: "Wishfora", state, createdAt: `2026-12-13T0${hour}:00:00.000Z`, url: "" });

  test("only the newest one counts, so a fixed failure is no news", () => {
    expect(newestDeploys({ deploys: [deploy("ERROR", 1), deploy("READY", 2)], failures: null })).toMatchObject([{ state: "READY" }]);
  });

  test("a running build is read every minute", () => {
    const record = (state: string) => ({ ...good({ deploys: [deploy(state, 1)], failures: null }), triedAt: new Date(NOW - 2 * 60_000).toISOString() });
    expect([isDue("vercel", record("BUILDING"), NOW), isDue("vercel", record("READY"), NOW)]).toEqual([true, false]);
  });

  test("a merge is named by what it brought", () => {
    expect(deployTitle("Merge pull request #251 from a/batch/next\n\nBatch: 12 changes (Merge remote-tracking branch 'origin…, …)")).toBe("12 changes");
    expect(deployTitle("Merge pull request #10 from a/batch/next\n\nBatch: fix: hide old results")).toBe("fix: hide old results");
    expect(deployTitle("feat: a thing\n\nwith details")).toBe("feat: a thing");
    expect(deployTitle(undefined)).toBe("");
  });
});

describe("what the stores say", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  const answer = (rules: Record<string, () => Response>) =>
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("oauth2.googleapis.com")) return Response.json({ access_token: "t" });
      const rule = Object.entries(rules).find(([part]) => url.includes(part));
      if (!rule) throw new Error(`No answer prepared for ${url}`);
      return rule[1]();
    });
  beforeEach(() => {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT", JSON.stringify({ client_email: "reader@example.com", private_key: privateKey }));
    vi.stubEnv("COMMAND_CENTER_CHROME_PUBLISHER", "publisher");
    vi.stubEnv("COMMAND_CENTER_PLAY_TRACKS", JSON.stringify({ Wishfora: "com.example.app/alpha" }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  test("Chrome: the published and the submitted version", async () => {
    const revision = (state: string, crxVersion: string) => ({ state, distributionChannels: [{ crxVersion, deployPercentage: 100 }] });
    answer({
      hinpbadooelepegdadnaiankdhpcfkni: () => Response.json({ publishedItemRevisionStatus: revision("PUBLISHED", "1.4.2"), submittedItemRevisionStatus: revision("PENDING_REVIEW", "1.4.3") }),
      fcbfmeclbgcidcjnjlbhpggcjpdeijbc: () => Response.json({ publishedItemRevisionStatus: revision("PUBLISHED", "2.3.3") }),
    });
    expect((await readChromeReviews()).reviews.map((review) => [review.product, review.version, review.state])).toEqual([["PromptVar", "1.4.2", "live"], ["PromptVar", "1.4.3", "review"], ["ViewportKit", "2.3.3", "live"]]);
  });

  test("Google Play: every release of the track", async () => {
    const release = (state: string, releaseName: string, versionCode: number) => ({ releaseName, releaseLifecycleState: `RELEASE_LIFECYCLE_STATE_${state}`, activeArtifacts: [{ versionCode }] });
    answer({ "applications/com.example.app/tracks/alpha/releases": () => Response.json({ releases: [release("IN_REVIEW", "1.0.1 (44) - Easier creation", 44), release("PUBLISHED", "Winter", 43), release("DRAFT", "1.0.1 (45)", 45)] }) });
    expect((await readPlayReviews()).reviews.map((review) => [review.version, review.state])).toEqual([["1.0.1 (44)", "review"], ["43", "live"]]);
  });

  test("an extension that Edge does not show yet is left out, other Edge problems are not", async () => {
    const listing = () => new Response("<div>No ratings</div><b>2 users</b><div>Version</div><div>1.4.2</div>");
    const firefox = () => Response.json({ average_daily_users: 0, current_version: { version: "1.4.3" } });
    const edge = (status: number) => ({ chromewebstore: listing, "addons.mozilla.org": firefox, ildjfldbcgennjenopgndcpmiginhgob: () => Response.json({ version: "1.4.1", activeInstallCount: 3, ratingCount: 0, averageRating: 0 }), fbmmmgdmhabiccgdkmcfbmpkelblbdde: () => new Response("", { status }) });
    answer(edge(404));
    expect((await readStores()).stores.filter((row) => row.store === "Edge")).toEqual([expect.objectContaining({ product: "PromptVar", version: "1.4.1", users: 3, rating: null })]);
    answer(edge(500));
    await expect(readStores()).rejects.toThrow("The Edge store answered with an error (500)");
  });
});
