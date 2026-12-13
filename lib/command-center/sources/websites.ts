import "server-only";
import { PORTFOLIO_URL, SITES } from "../config";
import { PRODUCTS, type Scope, type WebsiteData } from "../types";

async function knock(url: string): Promise<{ ok: boolean; status: number; ms: number }> {
  const started = Date.now();
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    await response.body?.cancel();
    return { ok: response.ok, status: response.status, ms: Date.now() - started };
  } catch {
    return { ok: false, status: 0, ms: Date.now() - started };
  }
}

/** Opens every site once. A site that fails is tried again before it counts as down. */
export async function readWebsites(): Promise<WebsiteData> {
  const sites: { product: Scope; name: string; url: string }[] = [...PRODUCTS.map((product) => ({ product, name: product, url: SITES[product].url })), { product: "All", name: "Majoolify", url: PORTFOLIO_URL }];
  return {
    sites: await Promise.all(sites.map(async (site) => {
      const first = await knock(site.url);
      return { ...site, ...(first.ok ? first : await knock(site.url)) };
    })),
  };
}
