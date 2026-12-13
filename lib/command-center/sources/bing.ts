import "server-only";
import { SITES } from "../config";
import { toDay } from "../days";
import { fetchJson } from "../http";
import { PRODUCTS, type BingData } from "../types";

export async function readBing(): Promise<BingData> {
  const days = await Promise.all(PRODUCTS.map(async (product) => {
    const query = new URLSearchParams({ siteUrl: `${SITES[product].url}/`, apikey: process.env.BING_WEBMASTER_KEY ?? "" });
    const answer = await fetchJson<{ d?: { Date: string; Clicks: number; Impressions: number }[] }>("Bing", `https://ssl.bing.com/webmaster/api.svc/json/GetRankAndTrafficStats?${query}`);
    // Bing writes a date as "/Date(1700000000000-0700)/".
    return (answer.d ?? []).map((row) => ({ date: toDay(Number(/\d+/.exec(row.Date)?.[0] ?? 0)), product, clicks: row.Clicks, impressions: row.Impressions }));
  }));
  return { days: days.flat().sort((a, b) => a.date.localeCompare(b.date)).filter((row) => row.date > "2000") };
}
