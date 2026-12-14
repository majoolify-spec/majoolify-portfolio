import "server-only";
import { isDevelopmentAdminEnvironment } from "../admin-environment";
import { callDatabase, hasDatabase } from "./database";
import { sampleSaved } from "./sample";
import { EMPTY_SAVED, type Note, type Reading, type Saved, type SourceId, type SourceRecord, type Submission } from "./types";

/** Without a database, local development shows made-up numbers kept in memory. */
export const usesSampleData = () => isDevelopmentAdminEnvironment() && !hasDatabase("WISHFORA");
const memory = globalThis as typeof globalThis & { __commandCenter?: Saved };
const sample = () => (memory.__commandCenter ??= sampleSaved());

/** Submissions are kept as one more record beside the sources, so the database needs no new table. */
const SUBMISSIONS = "submissions";
/** So is the encrypted key to the owner's Search Console. It is taken out before anything reaches the page. */
const GOOGLE_ACCESS = "googleAccess";

type Answer = Partial<Saved> & { sources?: Record<string, unknown> };
const load = () => callDatabase<Answer>("WISHFORA", "command_center_load");

export async function loadSaved(): Promise<Saved> {
  if (usesSampleData()) return structuredClone(sample());
  // Before the database is set up, the other sources are still shown, read anew each time.
  if (!hasDatabase("WISHFORA")) return EMPTY_SAVED;
  const answer = await load();
  const { [SUBMISSIONS]: kept, ...sources } = answer.sources ?? {};
  delete sources[GOOGLE_ACCESS];
  return { ...EMPTY_SAVED, ...answer, sources, submissions: (kept as { data?: Submission[] } | undefined)?.data ?? [] };
}

export async function saveSource(id: SourceId, record: SourceRecord): Promise<void> {
  if (!hasDatabase("WISHFORA")) return;
  await callDatabase("WISHFORA", "command_center_save_source", { p_id: id, p_record: record });
}

export async function loadGoogleAccess(): Promise<string | null> {
  if (!hasDatabase("WISHFORA")) return null;
  const kept = (await load()).sources?.[GOOGLE_ACCESS] as { data?: unknown } | undefined;
  return typeof kept?.data === "string" ? kept.data : null;
}

export async function saveGoogleAccess(locked: string): Promise<void> {
  await callDatabase("WISHFORA", "command_center_save_source", { p_id: GOOGLE_ACCESS, p_record: { data: locked } });
}

/** Changes the list as it is in the database right now, so a slow refresh cannot undo what the owner just did. */
export async function changeSubmissions(change: (items: Submission[]) => Submission[]): Promise<Submission[]> {
  const before = (await loadSaved()).submissions;
  const items = change(before);
  if (JSON.stringify(items) === JSON.stringify(before)) return before;
  if (usesSampleData()) sample().submissions = items;
  else if (hasDatabase("WISHFORA")) await callDatabase("WISHFORA", "command_center_save_source", { p_id: SUBMISSIONS, p_record: { data: items } });
  return items;
}

export async function saveReadings(rows: Reading[]): Promise<void> {
  if (!rows.length || !hasDatabase("WISHFORA")) return;
  await callDatabase("WISHFORA", "command_center_save_readings", { p_rows: rows });
}

export async function setDone(id: string, done: boolean): Promise<void> {
  if (usesSampleData()) {
    const saved = sample();
    saved.done = done ? [...new Set([...saved.done, id])] : saved.done.filter((other) => other !== id);
    return;
  }
  await callDatabase("WISHFORA", "command_center_set_done", { p_id: id, p_done: done });
}

export async function addNote(note: Note): Promise<void> {
  if (usesSampleData()) {
    sample().notes.push(note);
    return;
  }
  await callDatabase("WISHFORA", "command_center_add_note", { p_id: note.id, p_title: note.title, p_product: note.product, p_date: note.date });
}

export async function removeNote(id: string): Promise<void> {
  if (usesSampleData()) {
    const saved = sample();
    saved.notes = saved.notes.filter((note) => note.id !== id);
    return;
  }
  await callDatabase("WISHFORA", "command_center_remove_note", { p_id: id });
}
