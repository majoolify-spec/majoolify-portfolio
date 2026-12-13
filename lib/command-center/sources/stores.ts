import "server-only";
import { EXTENSIONS } from "../config";
import { fetchJson, fetchText, SourceError } from "../http";
import type { Product, StoreData, StoreRow } from "../types";

const toNumber = (text: string | undefined) => (text ? Number(text.replace(/\D/g, "")) : null);

/** Reads the public Chrome listing. It has no official API, so anything not found stays unknown. */
export function parseChromeListing(html: string): Pick<StoreRow, "version" | "users" | "rating" | "ratings"> {
  const words = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "|").replace(/\s*\|[\s|]*/g, "|");
  const version = /\|Version\|([\d.]+)\|/.exec(words)?.[1] ?? null;
  if (!version) throw new SourceError("The Chrome store page has changed and could not be read");
  const unrated = /\|No ratings\|/.test(words);
  return {
    version,
    users: toNumber(/\|([\d,]+)\+?\|users?\|/.exec(words)?.[1] ?? /\|([\d,]+)\+? users?\|/.exec(words)?.[1]),
    ratings: unrated ? 0 : toNumber(/\|([\d,]+) ratings?\|/.exec(words)?.[1]),
    rating: unrated ? null : Number(/([\d.]+) out of 5/.exec(words)?.[1]) || null,
  };
}

async function readChrome(product: Product, id: string): Promise<StoreRow> {
  const url = `https://chromewebstore.google.com/detail/${id}`;
  return { product, store: "Chrome", url, ...parseChromeListing(await fetchText("The Chrome store", `${url}?hl=en`)) };
}

async function readFirefox(product: Product, slug: string): Promise<StoreRow> {
  const addon = await fetchJson<{ average_daily_users?: number; current_version?: { version?: string }; ratings?: { average?: number; count?: number } }>("The Firefox store", `https://addons.mozilla.org/api/v5/addons/addon/${slug}/`);
  return {
    product,
    store: "Firefox",
    url: `https://addons.mozilla.org/en-US/firefox/addon/${slug}/`,
    version: addon.current_version?.version ?? null,
    users: addon.average_daily_users ?? null,
    ratings: addon.ratings?.count ?? null,
    rating: addon.ratings?.count ? addon.ratings.average ?? null : null,
  };
}

/** The public data behind the Edge listing. An extension still in its first review has none. */
async function readEdge(product: Product, id: string): Promise<StoreRow | null> {
  try {
    const addon = await fetchJson<{ version?: string; activeInstallCount?: number; averageRating?: number; ratingCount?: number }>("The Edge store", `https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/${id}`);
    return {
      product,
      store: "Edge",
      url: `https://microsoftedge.microsoft.com/addons/detail/${id}`,
      version: addon.version ?? null,
      users: addon.activeInstallCount ?? null,
      ratings: addon.ratingCount ?? null,
      rating: addon.ratingCount ? (addon.averageRating ?? null) : null,
    };
  } catch (error) {
    if (error instanceof SourceError && error.status === 404) return null;
    throw error;
  }
}

export async function readStores(): Promise<StoreData> {
  const rows = await Promise.all(EXTENSIONS.flatMap(({ product, chrome, edge, firefox }) => [readChrome(product, chrome), readEdge(product, edge), ...(firefox ? [readFirefox(product, firefox)] : [])]));
  return { stores: rows.filter((row) => row !== null) };
}
