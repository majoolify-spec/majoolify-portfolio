import { Dashboard } from "../../components/command-center/dashboard";
import { SignIn } from "../../components/command-center/sign-in";
import { TABS } from "../../components/command-center/tabs";
import { isOwner } from "../../lib/command-center/access";
import { missingKeys, SOURCE_IDS } from "../../lib/command-center/config";
import { localToday } from "../../lib/command-center/days";
import { SourceError } from "../../lib/command-center/http";
import { signInReady } from "../../lib/command-center/owner-sign-in";
import { loadSaved, usesSampleData } from "../../lib/command-center/store";
import { EMPTY_SAVED, PRODUCTS, type Saved, type SourceId } from "../../lib/command-center/types";

export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function CommandCenterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  if (!(await isOwner())) return <SignIn ready={signInReady()} denied={one(query.denied) === "1"} />;

  let saved: Saved = EMPTY_SAVED;
  let problem: string | null = null;
  try {
    saved = await loadSaved();
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    problem = error.message;
  }
  const now = new Date();
  return (
    <Dashboard
      initial={{ saved, now: now.getTime(), today: localToday(now) }}
      problem={problem}
      sample={usesSampleData()}
      missing={Object.fromEntries(SOURCE_IDS.map((id) => [id, usesSampleData() ? [] : missingKeys(id)])) as Record<SourceId, string[]>}
      tab={TABS.find((tab) => tab.id === one(query.tab))?.id ?? "today"}
      product={PRODUCTS.find((product) => product === one(query.product)) ?? "All"}
    />
  );
}
