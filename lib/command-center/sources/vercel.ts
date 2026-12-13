import "server-only";
import { addDays, toDay } from "../days";
import { envJson, fetchJson, fetchText, postJson, SourceError } from "../http";
import type { BillData, Scope, VercelData } from "../types";

const api = "https://api.vercel.com";
const headers = () => ({ authorization: `Bearer ${process.env.VERCEL_API_TOKEN}` });
const team = () => encodeURIComponent(process.env.VERCEL_TEAM_ID ?? "");

/** Newest production deploy of each site, and requests that failed on our side. */
export async function readVercel(now = Date.now()): Promise<VercelData> {
  // COMMAND_CENTER_VERCEL_PROJECTS maps a product to its Vercel project id.
  const projects = Object.entries(envJson<Partial<Record<Scope, string>>>("COMMAND_CENTER_VERCEL_PROJECTS")) as [Scope, string][];
  const deploys = await Promise.all(projects.map(async ([product, id]) => {
    // Cancelled deploys are merges that were not meant to go live, so they are not asked for.
    const answer = await fetchJson<{ deployments?: { state?: string; readyState?: string; created: number; inspectorUrl?: string }[] }>(
      "Vercel",
      `${api}/v6/deployments?teamId=${team()}&projectId=${encodeURIComponent(id)}&target=production&limit=1&state=BUILDING,ERROR,INITIALIZING,QUEUED,READY,BLOCKED`,
      { headers: headers() },
    );
    return (answer.deployments ?? []).map((deploy) => ({ product, state: deploy.state ?? deploy.readyState ?? "", createdAt: new Date(deploy.created).toISOString(), url: deploy.inspectorUrl ?? "" }));
  }));
  return { deploys: deploys.flat(), failures: await readFailures(projects, now) };
}

async function readFailures(projects: [Scope, string][], now: number): Promise<VercelData["failures"]> {
  try {
    const answer = await fetchJson<{ data?: { timestamp: string; project_id: string; vercel_request_count_sum: number }[] }>(
      "Vercel",
      `${api}/v2/observability/query?teamId=${team()}`,
      postJson({
        metric: "vercel.request.count",
        aggregation: "sum",
        scope: { type: "owner", ownerId: process.env.VERCEL_TEAM_ID },
        filter: "http_status ge 500",
        groupBy: ["project_id"],
        granularity: { days: 1 },
        startTime: `${addDays(toDay(now), -6)}T00:00:00.000Z`,
        endTime: new Date(now).toISOString(),
        limit: 50,
      }, headers()),
    );
    const product = new Map(projects.map(([name, id]) => [id, name]));
    return (answer.data ?? []).flatMap((row) => {
      const name = product.get(row.project_id);
      return name ? [{ product: name, date: toDay(row.timestamp), count: row.vercel_request_count_sum }] : [];
    });
  } catch (error) {
    // The deploys are still worth showing when only this question is refused.
    if (error instanceof SourceError) return null;
    throw error;
  }
}

type Charge = { ServiceName?: string; BilledCost?: number | string };

/** Costs since the first of the month. "Pro" is the plan itself, the rest is usage before the included credit. */
export async function readBill(now = Date.now()): Promise<BillData> {
  const from = `${toDay(now).slice(0, 7)}-01`;
  const to = addDays(toDay(now), 1);
  const text = await fetchText("Vercel", `${api}/v1/billing/charges?teamId=${team()}&from=${from}T00:00:00.000Z&to=${to}T00:00:00.000Z`, { headers: headers() }, 60_000);
  const services = new Map<string, number>();
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let charge: Charge;
    try {
      charge = JSON.parse(line) as Charge;
    } catch {
      throw new SourceError("Vercel gave a bill that could not be read");
    }
    const name = charge.ServiceName || "Other";
    services.set(name, (services.get(name) ?? 0) + (Number(charge.BilledCost) || 0));
  }
  const plan = services.get("Pro") ?? 0;
  services.delete("Pro");
  const rows = [...services].map(([name, cost]) => ({ name, cost })).sort((a, b) => b.cost - a.cost);
  return { from, to: toDay(now), plan, usage: rows.reduce((sum, row) => sum + row.cost, 0), services: rows.slice(0, 8) };
}
