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

export async function readStores(): Promise<StoreData> {
  return { stores: await Promise.all(EXTENSIONS.flatMap(({ product, chrome, firefox }) => [readChrome(product, chrome), ...(firefox ? [readFirefox(product, firefox)] : [])])) };
}
