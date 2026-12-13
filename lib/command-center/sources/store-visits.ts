import "server-only";
import { envJson, fetchJson, postJson } from "../http";
import type { Product, StoreVisitData } from "../types";
import { googleToken } from "./google";

/** Visits to the Chrome store listings. COMMAND_CENTER_GA_PROPERTIES maps a product to its Analytics property number. */
export async function readStoreVisits(): Promise<StoreVisitData> {
  const properties = Object.entries(envJson<Partial<Record<Product, string>>>("COMMAND_CENTER_GA_PROPERTIES")) as [Product, string][];
  const token = await googleToken("https://www.googleapis.com/auth/analytics.readonly");
  const days = await Promise.all(properties.map(async ([product, id]) => {
    const answer = await fetchJson<{ rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] }>(
      "Google Analytics",
      `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(id)}:runReport`,
      postJson({ dateRanges: [{ startDate: "89daysAgo", endDate: "today" }], dimensions: [{ name: "date" }], metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }], limit: 100 }, { authorization: `Bearer ${token}` }),
    );
    return (answer.rows ?? []).map((row) => ({
      date: row.dimensionValues[0].value.replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"),
      product,
      visitors: Number(row.metricValues[0].value) || 0,
      views: Number(row.metricValues[1].value) || 0,
    }));
  }));
  return { days: days.flat().sort((a, b) => a.date.localeCompare(b.date)) };
}
