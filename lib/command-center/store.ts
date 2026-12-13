import "server-only";
import { isDevelopmentAdminEnvironment } from "../admin-environment";
import { callDatabase, hasDatabase } from "./database";
import { sampleSaved } from "./sample";
import { EMPTY_SAVED, type Note, type Reading, type Saved, type SourceId, type SourceRecord } from "./types";

/** Without a database, local development shows made-up numbers kept in memory. */
export const usesSampleData = () => isDevelopmentAdminEnvironment() && !hasDatabase("WISHFORA");
const memory = globalThis as typeof globalThis & { __commandCenter?: Saved };
const sample = () => (memory.__commandCenter ??= sampleSaved());

export async function loadSaved(): Promise<Saved> {
  if (usesSampleData()) return structuredClone(sample());
  // Before the database is set up, the other sources are still shown, read anew each time.
  if (!hasDatabase("WISHFORA")) return EMPTY_SAVED;
  return { ...EMPTY_SAVED, ...(await callDatabase<Partial<Saved>>("WISHFORA", "command_center_load")) };
}

export async function saveSource(id: SourceId, record: SourceRecord): Promise<void> {
  if (!hasDatabase("WISHFORA")) return;
  await callDatabase("WISHFORA", "command_center_save_source", { p_id: id, p_record: record });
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
