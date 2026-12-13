import { addDays, daysBetween } from "@web-games/kit";
import type { DailyRun, Meta, Save } from "../save/types";

/** The daily board belongs to a UTC day: the server validates results by that date. */
export const utcDateKey = (date: Date): string => date.toISOString().slice(0, 10);

export type DailyStatus =
  | { readonly kind: "fresh" }
  | { readonly kind: "inProgress"; readonly run: DailyRun }
  | { readonly kind: "done"; readonly score: number };

/** One attempt per day: a banked score closes the day, an unfinished run is resumed, never restarted. */
export const dailyStatus = (save: Save, meta: Meta, today: string): DailyStatus => {
  const score = save.daily[today];
  if (score !== undefined) return { kind: "done", score };
  const run = meta.dailyRun;
  if (run !== null && run.date === today && !run.finished) return { kind: "inProgress", run };
  return { kind: "fresh" };
};

export interface Streak {
  /** Days in a row ending today (or yesterday while today is still open). */
  readonly current: number;
  readonly best: number;
}

export const streakOf = (daily: Readonly<Record<string, number>>, today: string): Streak => {
  const days = Object.keys(daily).sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous !== null && daysBetween(previous, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  let current = 0;
  let cursor = daily[today] !== undefined ? today : addDays(today, -1);
  while (daily[cursor] !== undefined) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
};

/** The most recent days (newest first) with their score or null, for the daily board's week view. */
export const recentDays = (
  daily: Readonly<Record<string, number>>,
  today: string,
  count: number,
): ReadonlyArray<{ readonly date: string; readonly score: number | null }> =>
  Array.from({ length: count }, (_, i) => {
    const date = addDays(today, -i);
    return { date, score: daily[date] ?? null };
  });
