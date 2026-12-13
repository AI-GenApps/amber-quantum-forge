import { isUtcDate, type SaveResult, type VersionedSave } from "@web-games/arcade-contract";
import { LEVEL_COUNT } from "./levels";
import type { State } from "./types";

/** v1 was the B1 stub `{ version, best }`; v2 is the real progress save. */
export const SAVE_VERSION = 2;

export interface LevelRecord {
  /** 0 = not cleared, 1..3. */
  readonly stars: number;
  /** Fewest moves of any win; 0 when not cleared. */
  readonly bestMoves: number;
  readonly bestScore: number;
}

export interface EndlessRecord {
  readonly bestScore: number;
  readonly bestTier: number;
  readonly games: number;
}

export interface DailyRecord {
  /** UTC date of the last daily played, or "" for never. */
  readonly lastDate: string;
  readonly lastScore: number;
  readonly bestScore: number;
  readonly played: number;
  /** Consecutive UTC days played, ending at `lastDate`. */
  readonly streak: number;
}

export interface Save extends VersionedSave {
  readonly levels: readonly LevelRecord[];
  readonly endless: EndlessRecord;
  readonly daily: DailyRecord;
}

const NO_LEVEL: LevelRecord = { stars: 0, bestMoves: 0, bestScore: 0 };
const NO_ENDLESS: EndlessRecord = { bestScore: 0, bestTier: 0, games: 0 };
const NO_DAILY: DailyRecord = { lastDate: "", lastScore: 0, bestScore: 0, played: 0, streak: 0 };
const MAX_NUMBER = 1_000_000_000;

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  levels: Array.from({ length: LEVEL_COUNT }, () => NO_LEVEL),
  endless: NO_ENDLESS,
  daily: NO_DAILY,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const count = (value: unknown, max = MAX_NUMBER): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;

const parseLevel = (value: unknown): LevelRecord | null => {
  if (!isObject(value)) return null;
  const stars = count(value.stars, 3);
  const bestMoves = count(value.bestMoves, 20_000);
  const bestScore = count(value.bestScore);
  if (stars === null || bestMoves === null || bestScore === null) return null;
  if ((stars === 0) !== (bestMoves === 0)) return null;
  return { stars, bestMoves, bestScore };
};

const parseEndless = (value: unknown): EndlessRecord | null => {
  if (!isObject(value)) return null;
  const bestScore = count(value.bestScore);
  const bestTier = count(value.bestTier, 12);
  const games = count(value.games);
  if (bestScore === null || bestTier === null || games === null) return null;
  return { bestScore, bestTier, games };
};

const parseDaily = (value: unknown): DailyRecord | null => {
  if (!isObject(value)) return null;
  const { lastDate } = value;
  const lastScore = count(value.lastScore);
  const bestScore = count(value.bestScore);
  const played = count(value.played);
  const streak = count(value.streak, 100_000);
  if (lastScore === null || bestScore === null || played === null || streak === null) return null;
  if (lastDate !== "" && !isUtcDate(lastDate)) return null;
  return { lastDate: lastDate as string, lastScore, bestScore, played, streak };
};

/** Migrations by the version they start from; each returns the shape of the next version. */
const MIGRATIONS: Readonly<Record<number, (old: Record<string, unknown>) => unknown>> = {
  1: (old) => ({
    ...emptySave(),
    endless: { ...NO_ENDLESS, bestScore: count(old.best) ?? 0 },
  }),
};

/** Checks (and migrates) untrusted data from storage or the cloud. Never throws. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  if (!isObject(input)) return { ok: false, error: "save must be an object" };
  let current: unknown = input;
  let version = input.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "unsupported save version" };
  }
  if (version > SAVE_VERSION) return { ok: false, error: "save is from a newer version" };
  while (version < SAVE_VERSION) {
    current = (MIGRATIONS[version] as (old: Record<string, unknown>) => unknown)(
      current as Record<string, unknown>,
    );
    version += 1;
  }
  const save = current as Record<string, unknown>;
  const { levels } = save;
  if (!Array.isArray(levels) || levels.length !== LEVEL_COUNT) {
    return { ok: false, error: `levels must list ${LEVEL_COUNT} records` };
  }
  const parsedLevels = levels.map(parseLevel);
  if (parsedLevels.some((level) => level === null)) {
    return { ok: false, error: "a level record is invalid" };
  }
  const endless = parseEndless(save.endless);
  if (!endless) return { ok: false, error: "endless record is invalid" };
  const daily = parseDaily(save.daily);
  if (!daily) return { ok: false, error: "daily record is invalid" };
  return {
    ok: true,
    value: { version: SAVE_VERSION, levels: parsedLevels as LevelRecord[], endless, daily },
  };
};

const better = (old: LevelRecord, next: LevelRecord): LevelRecord => ({
  stars: Math.max(old.stars, next.stars),
  bestMoves:
    old.bestMoves === 0 ? next.bestMoves : Math.min(old.bestMoves, next.bestMoves || old.bestMoves),
  bestScore: Math.max(old.bestScore, next.bestScore),
});

/** Records a finished level game (a loss only counts nothing; a win keeps the best of each number). */
export const recordLevel = (save: Save, state: State): Save => {
  if (state.mode !== "level" || state.status !== "won") return save;
  const levels = save.levels.slice();
  const old = levels[state.level - 1] as LevelRecord;
  levels[state.level - 1] = better(old, {
    stars: state.stars,
    bestMoves: state.moves,
    bestScore: state.score,
  });
  return { ...save, levels };
};

export const recordEndless = (save: Save, state: State): Save => {
  if (state.mode !== "endless" || state.status === "playing") return save;
  const { endless } = save;
  return {
    ...save,
    endless: {
      bestScore: Math.max(endless.bestScore, state.score),
      bestTier: Math.max(endless.bestTier, state.best),
      games: endless.games + 1,
    },
  };
};

const DAY_MS = 86_400_000;
const dayNumber = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** Records a finished daily board for `date` (UTC). A second result for the same day only raises the best. */
export const recordDaily = (save: Save, date: string, state: State): Save => {
  if (state.mode !== "daily" || state.status === "playing" || !isUtcDate(date)) return save;
  const { daily } = save;
  const sameDay = daily.lastDate === date;
  const nextDay = daily.lastDate !== "" && dayNumber(date) - dayNumber(daily.lastDate) === 1;
  return {
    ...save,
    daily: {
      lastDate: date,
      lastScore: sameDay ? Math.max(daily.lastScore, state.score) : state.score,
      bestScore: Math.max(daily.bestScore, state.score),
      played: daily.played + (sameDay ? 0 : 1),
      streak: sameDay ? daily.streak : nextDay ? daily.streak + 1 : 1,
    },
  };
};

export const totalStars = (save: Save): number =>
  save.levels.reduce((sum, level) => sum + level.stars, 0);

/** Level n is open when level n-1 has been cleared (level 1 always). */
export const isLevelUnlocked = (save: Save, id: number): boolean =>
  id >= 1 && id <= LEVEL_COUNT && (id === 1 || (save.levels[id - 2] as LevelRecord).stars > 0);

/** Progress as one number, used to pick the more advanced side when two saves differ. */
export const progressOf = (save: Save): number =>
  totalStars(save) * 10_000 + save.endless.games * 100 + save.daily.played;

/** The union of two saves: the best of every number, so syncing never loses progress. */
export const mergeSaves = (a: Save, b: Save): Save => {
  const later = a.daily.lastDate >= b.daily.lastDate ? a.daily : b.daily;
  return {
    version: SAVE_VERSION,
    levels: a.levels.map((level, i) => better(level, b.levels[i] as LevelRecord)),
    endless: {
      bestScore: Math.max(a.endless.bestScore, b.endless.bestScore),
      bestTier: Math.max(a.endless.bestTier, b.endless.bestTier),
      games: Math.max(a.endless.games, b.endless.games),
    },
    daily: {
      lastDate: later.lastDate,
      lastScore: later.lastScore,
      bestScore: Math.max(a.daily.bestScore, b.daily.bestScore),
      played: Math.max(a.daily.played, b.daily.played),
      streak: later.streak,
    },
  };
};
