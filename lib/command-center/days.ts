/* Days are YYYY-MM-DD strings in UTC, so they sort and compare as text. */

const DAY = 86_400_000;
export const toDay = (time: number | string | Date) => new Date(time).toISOString().slice(0, 10);
export const addDays = (day: string, count: number) => toDay(Date.parse(`${day}T00:00:00Z`) + count * DAY);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
/** `count` days ending on `last`, oldest first. */
export const daysUpTo = (last: string, count: number) => Array.from({ length: count }, (_, i) => addDays(last, i - count + 1));

/** The owner's own calendar day, for "today" and "tomorrow". */
export const localToday = (now: Date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: process.env.COMMAND_CENTER_TIME_ZONE || "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
