import "server-only";
import { missingKeys, SOURCE_IDS, SOURCES } from "./config";
import { toDay } from "./days";
import { SourceError } from "./http";
import { READERS } from "./sources";
import { loadSaved, saveReadings, saveSource, usesSampleData } from "./store";
import type { PeopleData, Reading, Saved, SourceId, SourceRecord, StoreData } from "./types";

const MINUTE = 60_000;
/** "Refresh now" reads everything again, except the bill, which is large and changes once a day. */
const FORCED: Partial<Record<SourceId, number>> = { bill: 60 };

export function isDue(id: SourceId, record: SourceRecord | undefined, now: number, force = false) {
  if (!record) return true;
  const minutes = force ? (FORCED[id] ?? 1) : SOURCES[id].minutes;
  // A failed read is tried again sooner than the next normal one.
  const wait = record.error ? Math.min(minutes, 15) : minutes;
  return now - Date.parse(record.triedAt) >= wait * MINUTE;
}

/** Numbers whose source only tells today's value, kept once a day so they can be drawn over time. */
export function dailyReadings(id: SourceId, data: unknown, date: string): Reading[] {
  if (id === "stores") {
    return (data as StoreData).stores.flatMap(({ product, store, users }) => (users === null ? [] : [{ date, product, metric: `users:${store}`, value: users }]));
  }
  if (id === "people") {
    return (data as PeopleData).products.flatMap(({ product, active30, paid }) => [
      { date, product, metric: "active30", value: active30 },
      { date, product, metric: "paid", value: paid },
    ]);
  }
  return [];
}

const sameReading = (a: Reading, b: Reading) => a.date === b.date && a.product === b.product && a.metric === b.metric;

/** Reads every source that is due, at the same time, and saves each answer. A failed read keeps the last good one. */
export async function refresh(force = false, now = Date.now()): Promise<Saved> {
  const saved = await loadSaved();
  if (usesSampleData()) return saved;
  const due = SOURCE_IDS.filter((id) => missingKeys(id).length === 0 && isDue(id, saved.sources[id], now, force));
  const readings: Reading[] = [];
  const records = await Promise.all(
    due.map(async (id) => {
      const triedAt = new Date().toISOString();
      let record: SourceRecord;
      try {
        const data = await READERS[id]();
        record = { data, okAt: triedAt, triedAt, error: null };
        readings.push(...dailyReadings(id, data, toDay(now)));
      } catch (error) {
        if (!(error instanceof SourceError)) console.error(`Command center: reading ${id} failed`, error);
        const before = saved.sources[id];
        record = {
          data: before?.data ?? null,
          okAt: before?.okAt ?? null,
          triedAt,
          error: error instanceof SourceError ? error.message : `${SOURCES[id].name} gave an answer that could not be read`,
        };
      }
      await saveSource(id, record);
      return [id, record] as const;
    }),
  );
  await saveReadings(readings);
  return {
    ...saved,
    sources: { ...saved.sources, ...Object.fromEntries(records) },
    readings: [...saved.readings.filter((old) => !readings.some((row) => sameReading(row, old))), ...readings],
  };
}
