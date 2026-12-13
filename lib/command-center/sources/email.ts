import "server-only";
import { fetchJson } from "../http";
import type { EmailData } from "../types";

type Report = { date: string; requests?: number; delivered?: number; hardBounces?: number; softBounces?: number; blocked?: number; uniqueOpens?: number };

/** Daily totals of the emails the products send. */
export async function readEmail(): Promise<EmailData> {
  const answer = await fetchJson<{ reports?: Report[] }>("Brevo", "https://api.brevo.com/v3/smtp/statistics/reports?days=30&limit=30&sort=asc", { headers: { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json" } });
  return {
    days: (answer.reports ?? []).map((day) => ({
      date: day.date,
      sent: day.requests ?? 0,
      delivered: day.delivered ?? 0,
      bounced: (day.hardBounces ?? 0) + (day.softBounces ?? 0) + (day.blocked ?? 0),
      opened: day.uniqueOpens ?? 0,
    })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}
