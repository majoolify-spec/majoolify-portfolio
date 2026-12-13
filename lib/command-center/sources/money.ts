import "server-only";
import { addDays, toDay } from "../days";
import { envJson, fetchJson, SourceError } from "../http";
import type { MoneyData, Product } from "../types";

type Item = { quantity: number; price?: { product_id: string; unit_price: { amount: string; currency_code: string }; billing_cycle?: { interval: string; frequency: number } | null } };
type Page<T> = { data: T[]; meta?: { pagination?: { next?: string; has_more?: boolean } } };
type Totals = { earnings?: string | null; currency_code?: string };
type Transaction = { created_at: string; billed_at?: string | null; items: Item[]; details?: { payout_totals?: Totals | null; adjusted_payout_totals?: Totals | null } };
type Subscription = { items: Item[] };

const API = "https://api.paddle.com";
const MAX_PAGES = 20;
const MONTHS: Record<string, number> = { day: 12 / 365, week: 12 / 52, month: 1, year: 12 };

async function readAll<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  let url: string | undefined = `${API}${path}`;
  for (let page = 0; url; page += 1) {
    if (page >= MAX_PAGES) throw new SourceError("Paddle has more sales than this page can add up");
    const answer: Page<T> = await fetchJson<Page<T>>("Paddle", url, { headers: { authorization: `Bearer ${process.env.PADDLE_READ_KEY}` } });
    rows.push(...answer.data);
    const next = answer.meta?.pagination;
    // The key must never follow a link to another host.
    url = next?.has_more && next.next?.startsWith(`${API}/`) ? next.next : undefined;
  }
  return rows;
}

/** What is left of each sale after tax, fees and refunds, and the value of running subscriptions. */
export async function readMoney(now = Date.now()): Promise<MoneyData> {
  // COMMAND_CENTER_PADDLE_PRODUCTS maps a Paddle product id to a product name.
  const names = envJson<Record<string, Product>>("COMMAND_CENTER_PADDLE_PRODUCTS");
  const owner = (items: Item[]) => items.map((item) => names[item.price?.product_id ?? ""]).find(Boolean);
  const since = `${addDays(toDay(now), -180)}T00:00:00Z`;
  const [transactions, subscriptions] = await Promise.all([
    readAll<Transaction>(`/transactions?status=completed&per_page=200&created_at%5BGTE%5D=${encodeURIComponent(since)}`),
    readAll<Subscription>("/subscriptions?status=active&per_page=200"),
  ]);
  let currency = "USD";
  const sales = transactions.flatMap((sale) => {
    const product = owner(sale.items);
    const totals = sale.details?.adjusted_payout_totals ?? sale.details?.payout_totals;
    if (!product || !totals?.earnings) return [];
    currency = totals.currency_code ?? currency;
    return [{ product, date: toDay(sale.billed_at ?? sale.created_at), amount: Number(totals.earnings) / 100 }];
  });
  return {
    currency,
    sales,
    subscriptions: subscriptions.flatMap((subscription) => {
      const product = owner(subscription.items);
      if (!product) return [];
      const monthly = subscription.items.reduce((sum, { price, quantity }) => {
        const cycle = price?.billing_cycle;
        return cycle ? sum + (Number(price!.unit_price.amount) / 100) * quantity / ((MONTHS[cycle.interval] ?? 1) * cycle.frequency) : sum;
      }, 0);
      return [{ product, monthly }];
    }),
  };
}
