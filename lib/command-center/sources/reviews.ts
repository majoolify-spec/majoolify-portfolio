import "server-only";
import { EXTENSIONS } from "../config";
import { envJson, fetchJson } from "../http";
import type { Product, ReviewData, SubmissionState } from "../types";
import { googleToken } from "./google";

type Review = ReviewData["reviews"][number];

const CHROME: Record<string, SubmissionState> = { PENDING_REVIEW: "review", STAGED: "ready", PUBLISHED: "live", PUBLISHED_TO_TESTERS: "live", REJECTED: "rejected" };
type Revision = { state?: string; distributionChannels?: { crxVersion?: string }[] };

/** What the Chrome store says about the published and the submitted version of each extension. */
export async function readChromeReviews(): Promise<ReviewData> {
  const headers = { authorization: `Bearer ${await googleToken("https://www.googleapis.com/auth/chromewebstore.readonly")}` };
  const publisher = encodeURIComponent(process.env.COMMAND_CENTER_CHROME_PUBLISHER!.trim());
  const answers = await Promise.all(EXTENSIONS.map(async ({ product, chrome }) => {
    const item = await fetchJson<{ publishedItemRevisionStatus?: Revision; submittedItemRevisionStatus?: Revision }>("The Chrome store", `https://chromewebstore.googleapis.com/v2/publishers/${publisher}/items/${chrome}:fetchStatus`, { headers });
    return [item.publishedItemRevisionStatus, item.submittedItemRevisionStatus].flatMap((revision): Review[] => {
      const state = CHROME[revision?.state ?? ""];
      const version = revision?.distributionChannels?.[0]?.crxVersion;
      return state && version ? [{ product, place: "Chrome", version, state }] : [];
    });
  }));
  return { reviews: answers.flat() };
}

// "Approved, not published" and "not sent for review" both wait for a click of the owner.
const PLAY: Record<string, SubmissionState> = { NOT_SENT_FOR_REVIEW: "ready", IN_REVIEW: "review", APPROVED_NOT_PUBLISHED: "ready", NOT_APPROVED: "rejected", PUBLISHED: "live" };

/** What Google Play says about the releases of one test or production track of each app. */
export async function readPlayReviews(): Promise<ReviewData> {
  // COMMAND_CENTER_PLAY_TRACKS maps a product to "package.name/track".
  const tracks = Object.entries(envJson<Partial<Record<Product, string>>>("COMMAND_CENTER_PLAY_TRACKS")) as [Product, string][];
  const headers = { authorization: `Bearer ${await googleToken("https://www.googleapis.com/auth/androidpublisher")}` };
  const answers = await Promise.all(tracks.map(async ([product, place]) => {
    const [app, track = "production"] = place.split("/");
    const { releases = [] } = await fetchJson<{ releases?: { releaseName?: string; releaseLifecycleState?: string; activeArtifacts?: { versionCode?: number }[] }[] }>("Google Play", `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(app)}/tracks/${encodeURIComponent(track)}/releases`, { headers });
    return releases.flatMap((release): Review[] => {
      const state = PLAY[(release.releaseLifecycleState ?? "").replace("RELEASE_LIFECYCLE_STATE_", "")];
      // Releases are named "1.0.1 (44) - what is new" by default.
      const version = /^[\d.]+ \(\d+\)/.exec(release.releaseName ?? "")?.[0] ?? String(release.activeArtifacts?.[0]?.versionCode ?? "");
      return state && version ? [{ product, place: "Google Play", version, state }] : [];
    });
  }));
  return { reviews: answers.flat() };
}
