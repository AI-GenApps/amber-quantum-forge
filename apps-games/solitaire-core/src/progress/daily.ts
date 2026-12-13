import { dayNumber, formatDate, type UtcDate } from "../dates";
import { ARCHIVE_DAYS } from "../economy";
import type { VariantId } from "../types";
import { bestStars, type StarCount, starsForWin } from "./stars";
import {
  recordArchive,
  recordDaily,
  type StreakEvent,
  type StreakState,
  type StreakUpdate,
} from "./streak";

export type DailyKind = "daily" | "archive";

export interface DailyResult {
  readonly stars: StarCount;
  readonly seconds: number;
  readonly moves: number;
  readonly kind: DailyKind;
}

export type DailyResults = Readonly<Record<string, DailyResult>>;

export interface DailyWin {
  readonly hints: number;
  readonly seconds: number;
  readonly moves: number;
}

export interface DailyProgress {
  readonly streak: StreakState;
  readonly results: DailyResults;
}

export interface DailyOutcome {
  readonly progress: DailyProgress;
  readonly kind: DailyKind | null;
  readonly event: StreakEvent | null;
  readonly improved: boolean;
}

export const resultKey = (date: UtcDate, variant: VariantId): string =>
  `${formatDate(date)}|${variant}`;

export const classifyDate = (today: UtcDate, date: UtcDate): DailyKind | null => {
  const back = dayNumber(today) - dayNumber(date);
  if (back === 0) return "daily";
  return back >= 1 && back <= ARCHIVE_DAYS ? "archive" : null;
};

export const dailiesWon = (results: DailyResults): number =>
  Object.values(results).filter((result) => result.kind === "daily").length;

export const archiveWon = (results: DailyResults): number =>
  Object.values(results).filter((result) => result.kind === "archive").length;

const positive = (value: number): boolean => Number.isFinite(value) && value > 0;

const merge = (before: DailyResult | undefined, kind: DailyKind, win: DailyWin): DailyResult => {
  const stars = starsForWin(win.hints);
  const seconds = positive(win.seconds) ? win.seconds : 0;
  const moves = positive(win.moves) ? win.moves : 0;
  if (!before) return { stars, seconds, moves, kind };
  const lower = (a: number, b: number): number =>
    a > 0 && b > 0 ? Math.min(a, b) : Math.max(a, b);
  return {
    stars: bestStars(before.stars, stars),
    seconds: lower(before.seconds, seconds),
    moves: lower(before.moves, moves),
    kind: before.kind,
  };
};

const same = (a: DailyResult | undefined, b: DailyResult): boolean =>
  a !== undefined && a.stars === b.stars && a.seconds === b.seconds && a.moves === b.moves;

export const winDaily = (
  progress: DailyProgress,
  today: UtcDate,
  date: UtcDate,
  variant: VariantId,
  win: DailyWin,
): DailyOutcome => {
  const kind = classifyDate(today, date);
  if (kind === null) return { progress, kind: null, event: null, improved: false };
  const key = resultKey(date, variant);
  const merged = merge(progress.results[key], kind, win);
  const improved = !same(progress.results[key], merged);
  const update: StreakUpdate =
    kind === "daily" ? recordDaily(progress.streak, date) : recordArchive(progress.streak);
  return {
    progress: { streak: update.state, results: { ...progress.results, [key]: merged } },
    kind,
    event: update.event,
    improved,
  };
};
