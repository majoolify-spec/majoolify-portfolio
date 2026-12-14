import "server-only";
import { SITES } from "../config";
import { addDays, daysUpTo, toDay } from "../days";
import { searchToken } from "../google-access";
import { fetchJson, postJson } from "../http";
import { PRODUCTS, type Product, type SearchData, type SearchRow } from "../types";

const DAYS = 180;
type Row = { keys: string[]; clicks: number; impressions: number; position: number };

/** Clicks, times shown and position from Google Search Console, read with the owner's permission. */
export async function readSearch(now = Date.now()): Promise<SearchData> {
  const headers = { authorization: `Bearer ${await searchToken()}` };
  const today = toDay(now);

  const perProduct = await Promise.all(PRODUCTS.map(readProduct));

  async function readProduct(product: Product) {
    const base = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(`sc-domain:${SITES[product].domain}`)}`;
    const ask = async (dimension: string, days: number, rowLimit: number) =>
      (await fetchJson<{ rows?: Row[] }>("Search Console", `${base}/searchAnalytics/query`, postJson({ startDate: addDays(today, -days), endDate: today, dimensions: [dimension], rowLimit, dataState: "final" }, headers))).rows ?? [];
    const [days, terms, pages, sitemaps] = await Promise.all([
      ask("date", DAYS, 1000),
      ask("query", 30, 25),
      ask("page", 30, 25),
      fetchJson<{ sitemap?: { path: string; errors?: string; warnings?: string }[] }>("Search Console", `${base}/sitemaps`, { headers }),
    ]);
    return { product, days, terms, pages, sitemaps: sitemaps.sitemap ?? [] };
  }

  // Google leaves out days without any view: fill them with zeros up to the newest published day.
  const last = perProduct.flatMap((item) => item.days.map((row) => row.keys[0])).sort().at(-1);
  const named = (product: Product, rows: Row[]): SearchRow[] => rows.map((row) => ({ product, text: row.keys[0], clicks: row.clicks, impressions: row.impressions, position: row.position }));
  return {
    days: last ? perProduct.flatMap(({ product, days }) => {
      const byDay = new Map(days.map((row) => [row.keys[0], row]));
      return daysUpTo(last, DAYS).map((date) => {
        const row = byDay.get(date);
        return { date, product, clicks: row?.clicks ?? 0, impressions: row?.impressions ?? 0, position: row?.position ?? null };
      });
    }) : [],
    terms: perProduct.flatMap(({ product, terms }) => named(product, terms)),
    pages: perProduct.flatMap(({ product, pages }) => named(product, pages)),
    sitemaps: perProduct.flatMap(({ product, sitemaps }) => sitemaps.map((map) => ({ product, path: map.path, errors: Number(map.errors) || 0, warnings: Number(map.warnings) || 0 }))),
  };
}
