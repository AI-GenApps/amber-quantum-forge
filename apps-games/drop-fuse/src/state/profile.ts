import { isUtcDate } from "@web-games/arcade-contract";
import { emptySave, type Save } from "@web-games/drop-fuse-core";

/** Undos a player may use in one game. Each move can be undone once (one step, never a chain). */
export const UNDOS_PER_GAME = 3;

export interface Streak {
  readonly count: number;
  readonly best: number;
  /** UTC date of the last finished daily, or null. */
  readonly last: string | null;
}

export interface Session {
  readonly undosLeft: number;
  /** Move count right after the last undo; undo is blocked until a new move is played. */
  readonly undoneAt: number | null;
}

/** The daily board in progress: today's seed is derived from `date`, so only the moves are kept. */
export interface DailyRun {
  readonly date: string;
  readonly moves: string;
}

export interface AppData {
  readonly onboarded: boolean;
  readonly streak: Streak;
  readonly dailyRun: DailyRun | null;
  readonly dailiesPlayed: number;
  readonly classic: Session;
  readonly daily: Session;
}

export interface Profile {
  readonly save: Save;
  readonly app: AppData;
}

export const freshSession = (): Session => ({ undosLeft: UNDOS_PER_GAME, undoneAt: null });

export const defaultApp = (): AppData => ({
  onboarded: false,
  streak: { count: 0, best: 0, last: null },
  dailyRun: null,
  dailiesPlayed: 0,
  classic: freshSession(),
  daily: freshSession(),
});

export const defaultProfile = (): Profile => ({ save: emptySave(), app: defaultApp() });

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const count = (value: unknown, max = 1_000_000_000): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max
    ? value
    : null;

const parseSession = (value: unknown): Session => {
  if (!isRecord(value)) return freshSession();
  const left = count(value.undosLeft, UNDOS_PER_GAME);
  const at = count(value.undoneAt);
  return { undosLeft: left ?? UNDOS_PER_GAME, undoneAt: at };
};

const parseStreak = (value: unknown): Streak => {
  if (!isRecord(value)) return defaultApp().streak;
  const current = count(value.count) ?? 0;
  const best = Math.max(current, count(value.best) ?? 0);
  const last = isUtcDate(value.last) ? value.last : null;
  return { count: last === null ? 0 : current, best, last };
};

const parseDailyRun = (value: unknown): DailyRun | null => {
  if (!isRecord(value) || !isUtcDate(value.date) || typeof value.moves !== "string") return null;
  return { date: value.date, moves: value.moves };
};

/** Repairs untrusted app data field by field; never throws. */
export const parseApp = (input: unknown): AppData | null => {
  if (!isRecord(input)) return null;
  return {
    onboarded: input.onboarded === true,
    streak: parseStreak(input.streak),
    dailyRun: parseDailyRun(input.dailyRun),
    dailiesPlayed: count(input.dailiesPlayed) ?? 0,
    classic: parseSession(input.classic),
    daily: parseSession(input.daily),
  };
};
