import "server-only";
import { envJson, fetchJson } from "../http";
import type { GithubData, Scope } from "../types";

type Run = { name?: string; workflow_id: number; conclusion: string | null; status: string; created_at: string; html_url: string };

/** An automation that was moved or stopped would otherwise show its last result forever. */
const MAX_AGE = 7 * 86_400_000;

/** The newest finished run of each automation on each repository's main branch, from the last 7 days. */
export async function readGithub(now = Date.now()): Promise<GithubData> {
  // COMMAND_CENTER_GITHUB_REPOS maps a product to "owner/name@branch".
  const repos = Object.entries(envJson<Partial<Record<Scope, string>>>("COMMAND_CENTER_GITHUB_REPOS")) as [Scope, string][];
  const runs = await Promise.all(repos.map(async ([product, place]) => {
    const [repo, branch = "main"] = place.split("@");
    const answer = await fetchJson<{ workflow_runs?: Run[] }>("GitHub", `https://api.github.com/repos/${repo}/actions/runs?branch=${encodeURIComponent(branch)}&status=completed&per_page=30`, {
      headers: { authorization: `Bearer ${process.env.GITHUB_READ_TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
    });
    const newest = new Map<number, Run>();
    for (const run of answer.workflow_runs ?? []) {
      if (now - Date.parse(run.created_at) <= MAX_AGE && !newest.has(run.workflow_id)) newest.set(run.workflow_id, run);
    }
    return [...newest.values()].map((run) => ({ product, name: run.name ?? "Automation", conclusion: run.conclusion ?? run.status, createdAt: run.created_at, url: run.html_url }));
  }));
  return { runs: runs.flat() };
}
