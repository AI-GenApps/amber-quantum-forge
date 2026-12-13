import {
  isUtcDate,
  MAX_ENCODED_LENGTH,
  type SaveResult,
  type Seed,
  utcDateOf,
  type VersionedSave,
} from "@web-games/arcade-contract";
import { replay } from "./game";
import { decodeMoves } from "./moves";
import { MAX_TIER } from "./tiers";

export const SAVE_VERSION = 2;

export type GameMode = "classic" | "daily";

/** A game to continue: rebuilt from the seed and the moves, so a save never holds a board. */
export interface Resume {
  readonly mode: GameMode;
  readonly seed: Seed;
  /** The UTC date of a daily board; null for a classic game. */
  readonly date: string | null;
  /** Encoded moves (`encodeMoves`) of the unfinished game. */
  readonly moves: string;
}

export interface DailyResult {
  readonly date: string;
  readonly score: number;
}

export interface Streak {
  /** Consecutive UTC days with a finished daily board, ending at `lastDate`. */
  readonly count: number;
  readonly lastDate: string | null;
}

export interface Save extends VersionedSave {
  readonly version: typeof SAVE_VERSION;
  readonly bestScore: number;
  /** Highest tier ever reached (0 before the first game). */
  readonly bestTier: number;
  readonly gamesPlayed: number;
  /** The player's latest daily result, or null. */
  readonly daily: DailyResult | null;
  readonly streak: Streak;
  readonly resume: Resume | null;
}

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  bestScore: 0,
  bestTier: 0,
  gamesPlayed: 0,
  daily: null,
  streak: { count: 0, lastDate: null },
  resume: null,
});

type Obj = Record<string, unknown>;
const isObject = (value: unknown): value is Obj =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;

/** Version n to n + 1. Add one entry per `SAVE_VERSION` bump; `validateSave` chains them. */
const MIGRATIONS: Readonly<Record<number, (old: Obj) => Obj>> = {
  1: (old) => ({
    ...emptySave(),
    version: 2,
    bestScore: old.best,
  }),
};

const migrate = (input: Obj): SaveResult<Obj> => {
  const first = input.version;
  if (!isCount(first) || first < 1) return { ok: false, error: "save has no version" };
  if (first > SAVE_VERSION) return { ok: false, error: "save is from a newer version" };
  let current = input;
  for (let version = first; version < SAVE_VERSION; version += 1) {
    const step = MIGRATIONS[version];
    if (step === undefined) return { ok: false, error: "unsupported save version" };
    current = step(current);
  }
  return { ok: true, value: current };
};

const parseResume = (value: unknown): SaveResult<Resume | null> => {
  if (value === null) return { ok: true, value: null };
  if (!isObject(value)) return { ok: false, error: "resume must be an object or null" };
  const { mode, seed, date, moves } = value;
  if (mode !== "classic" && mode !== "daily") return { ok: false, error: "bad resume mode" };
  if (!isCount(seed, 0xffffffff)) return { ok: false, error: "bad resume seed" };
  if (mode === "daily" ? !isUtcDate(date) : date !== null) {
    return { ok: false, error: "bad resume date" };
  }
  if (typeof moves !== "string" || moves.length > MAX_ENCODED_LENGTH) {
    return { ok: false, error: "bad resume moves" };
  }
  const decoded = decodeMoves(moves);
  if (!decoded.ok) return { ok: false, error: "bad resume moves" };
  const played = replay(seed, decoded.moves);
  if (!played.valid || played.finished) {
    return { ok: false, error: "resume is not a game in progress" };
  }
  return {
    ok: true,
    value: { mode, seed, date: mode === "daily" ? (date as string) : null, moves },
  };
};

const parseDaily = (value: unknown): SaveResult<DailyResult | null> => {
  if (value === null) return { ok: true, value: null };
  if (!isObject(value) || !isUtcDate(value.date) || !isCount(value.score)) {
    return { ok: false, error: "bad daily result" };
  }
  return { ok: true, value: { date: value.date, score: value.score } };
};

const parseStreak = (value: unknown): SaveResult<Streak> => {
  if (!isObject(value) || !isCount(value.count)) return { ok: false, error: "bad streak" };
  const { count, lastDate } = value;
  if (lastDate !== null && !isUtcDate(lastDate)) return { ok: false, error: "bad streak date" };
  if ((lastDate === null) !== (count === 0)) return { ok: false, error: "bad streak" };
  return { ok: true, value: { count, lastDate } };
};

/** Checks untrusted data (migrating older versions); never throws. Unknown fields are dropped. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  if (!isObject(input)) return { ok: false, error: "save must be an object" };
  const migrated = migrate(input);
  if (!migrated.ok) return migrated;
  const save = migrated.value;
  if (!isCount(save.bestScore)) return { ok: false, error: "bestScore must be a number >= 0" };
  if (!isCount(save.bestTier, MAX_TIER)) return { ok: false, error: "bestTier is out of range" };
  if (!isCount(save.gamesPlayed)) return { ok: false, error: "gamesPlayed must be a number >= 0" };
  const daily = parseDaily(save.daily);
  if (!daily.ok) return daily;
  const streak = parseStreak(save.streak);
  if (!streak.ok) return streak;
  const resume = parseResume(save.resume);
  if (!resume.ok) return resume;
  return {
    ok: true,
    value: {
      version: SAVE_VERSION,
      bestScore: save.bestScore,
      bestTier: save.bestTier,
      gamesPlayed: save.gamesPlayed,
      daily: daily.value,
      streak: streak.value,
      resume: resume.value,
    },
  };
};

const dayBefore = (date: string): string => utcDateOf(Date.parse(`${date}T00:00:00Z`) - 86_400_000);

export interface FinishedGame {
  readonly mode: GameMode;
  readonly score: number;
  /** Highest tier of the game. */
  readonly best: number;
  /** The UTC date of a daily board. */
  readonly date?: string;
}

/** The save after a game ended: records, games played, daily result and streak; clears `resume`. */
export const recordFinishedGame = (save: Save, game: FinishedGame): Save => {
  const next: Save = {
    ...save,
    bestScore: Math.max(save.bestScore, game.score),
    bestTier: Math.max(save.bestTier, game.best),
    gamesPlayed: save.gamesPlayed + 1,
    resume: null,
  };
  if (game.mode !== "daily" || game.date === undefined) return next;
  const same = save.daily?.date === game.date;
  const streak =
    save.streak.lastDate === game.date
      ? save.streak
      : {
          count: save.streak.lastDate === dayBefore(game.date) ? save.streak.count + 1 : 1,
          lastDate: game.date,
        };
  return {
    ...next,
    daily: {
      date: game.date,
      score: same ? Math.max(save.daily?.score ?? 0, game.score) : game.score,
    },
    streak,
  };
};

/** Two saves of one player (this device and the cloud) as one: every record keeps its best. */
export const mergeSaves = (a: Save, b: Save): Save => {
  const daily =
    a.daily === null || b.daily === null
      ? (a.daily ?? b.daily)
      : a.daily.date === b.daily.date
        ? { date: a.daily.date, score: Math.max(a.daily.score, b.daily.score) }
        : a.daily.date > b.daily.date
          ? a.daily
          : b.daily;
  const lastA = a.streak.lastDate ?? "";
  const lastB = b.streak.lastDate ?? "";
  const streak =
    lastA !== lastB
      ? lastA > lastB
        ? a.streak
        : b.streak
      : { ...a.streak, count: Math.max(a.streak.count, b.streak.count) };
  const resume =
    a.resume !== null && b.resume !== null
      ? a.resume.moves.length >= b.resume.moves.length
        ? a.resume
        : b.resume
      : (a.resume ?? b.resume);
  return {
    version: SAVE_VERSION,
    bestScore: Math.max(a.bestScore, b.bestScore),
    bestTier: Math.max(a.bestTier, b.bestTier),
    gamesPlayed: Math.max(a.gamesPlayed, b.gamesPlayed),
    daily,
    streak,
    resume,
  };
};
