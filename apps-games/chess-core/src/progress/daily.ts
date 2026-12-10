import { ARCHIVE_DAYS, dayNumber, formatDate, type LocalDate } from "../daily";
import { bestStars, type StarCount, starsFor } from "./stars";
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
  readonly kind: DailyKind;
}

export type DailyResults = Readonly<Record<string, DailyResult>>;

export interface DailySolve {
  readonly hints: number;
  readonly shownSolution: boolean;
  readonly seconds: number;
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

export const classifyDate = (today: LocalDate, date: LocalDate): DailyKind | null => {
  const back = dayNumber(today) - dayNumber(date);
  if (back === 0) return "daily";
  return back >= 1 && back <= ARCHIVE_DAYS ? "archive" : null;
};

export const dailiesSolved = (results: DailyResults): number =>
  Object.values(results).filter((result) => result.kind === "daily").length;

export const archiveSolved = (results: DailyResults): number =>
  Object.values(results).filter((result) => result.kind === "archive").length;

const mergeResult = (
  before: DailyResult | undefined,
  kind: DailyKind,
  solve: DailySolve,
): DailyResult => {
  const stars = starsFor(solve.hints, solve.shownSolution);
  const seconds = solve.seconds > 0 && Number.isFinite(solve.seconds) ? solve.seconds : 0;
  if (!before) return { stars, seconds, kind };
  const bestSeconds =
    seconds > 0 && !solve.shownSolution
      ? Math.min(before.seconds > 0 ? before.seconds : seconds, seconds)
      : before.seconds;
  return {
    stars: bestStars(before.stars, stars) as StarCount,
    seconds: bestSeconds,
    kind: before.kind,
  };
};

const sameResult = (a: DailyResult | undefined, b: DailyResult): boolean =>
  a !== undefined && a.stars === b.stars && a.seconds === b.seconds;

export const solveDaily = (
  progress: DailyProgress,
  today: LocalDate,
  date: LocalDate,
  solve: DailySolve,
): DailyOutcome => {
  const kind = classifyDate(today, date);
  if (kind === null) return { progress, kind: null, event: null, improved: false };
  const key = formatDate(date);
  const merged = mergeResult(progress.results[key], kind, solve);
  const improved = !sameResult(progress.results[key], merged);
  const update: StreakUpdate =
    kind === "daily" ? recordDaily(progress.streak, date) : recordArchive(progress.streak);
  return {
    progress: { streak: update.state, results: { ...progress.results, [key]: merged } },
    kind,
    event: update.event,
    improved,
  };
};
