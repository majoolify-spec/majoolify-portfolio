import { isOwner } from "../../../../lib/command-center/access";
import { isTimer } from "../../../../lib/command-center/cron";
import { hasDatabase } from "../../../../lib/command-center/database";
import { localToday } from "../../../../lib/command-center/days";
import { SourceError } from "../../../../lib/command-center/http";
import { refresh } from "../../../../lib/command-center/refresh";

export const maxDuration = 120;

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

function failure(error: unknown) {
  if (error instanceof SourceError) return answer({ error: error.message }, 502);
  console.error("Command center: refresh failed", error);
  return answer({ error: "The numbers could not be refreshed" }, 500);
}

/** The hourly timer in vercel.json: reads what is due and saves it, also when nobody has the page open. */
export async function GET(request: Request) {
  if (!isTimer(request)) return answer({ error: "Not allowed" }, 401);
  if (!hasDatabase("WISHFORA")) return answer({ error: "No database to save to yet" }, 503);
  try {
    const { sources } = await refresh();
    return answer({ failing: Object.entries(sources).flatMap(([id, record]) => (record?.error ? [id] : [])) });
  } catch (error) {
    return failure(error);
  }
}

/** The open page: reads what is due, or everything with ?all=1, and sends it back. */
export async function POST(request: Request) {
  if (!(await isOwner())) return answer({ error: "Not signed in" }, 401);
  try {
    const saved = await refresh(new URL(request.url).searchParams.get("all") === "1");
    return answer({ saved, now: Date.now(), today: localToday() });
  } catch (error) {
    return failure(error);
  }
}
