import type { SaveResult, VersionedSave } from "@web-games/arcade-contract";
import { BOOK_MASK, ELEMENT_COUNT, TOP_TIER } from "./elements";
import type { State } from "./game";

export const SAVE_VERSION = 2;

/** The persisted profile of the player (local storage and cloud). Plain JSON. */
export interface Save extends VersionedSave {
  /** Highest score of any game. */
  readonly best: number;
  /** Highest tier ever reached (0 = pebble). */
  readonly bestTier: number;
  /** Games finished or abandoned. */
  readonly games: number;
  /** Collection book: bit `t` is set once tier `t` was discovered. */
  readonly book: number;
  /** Catalysts merged over all games. */
  readonly catalysts: number;
}

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  best: 0,
  bestTier: 0,
  games: 0,
  book: 0,
  catalysts: 0,
});

type Raw = Record<string, unknown>;

/**
 * One step per old version: `SAVE_MIGRATIONS[n]` turns a version `n` save into version `n + 1`.
 * Add a step here (and bump `SAVE_VERSION`) whenever the shape changes.
 */
export const SAVE_MIGRATIONS: Readonly<Record<number, (old: Raw) => Raw>> = {
  // v1 (B1 stub) only had the best score; the book and counters start empty.
  1: (old) => ({ ...old, version: 2, bestTier: 0, games: 0, book: 0, catalysts: 0 }),
};

const isCount = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;

/** Checks and migrates untrusted data. Never throws. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "save must be an object" };
  }
  let raw = input as Raw;
  const version = raw.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "save has no valid version" };
  }
  if (version > SAVE_VERSION) return { ok: false, error: "save is from a newer version" };
  for (let at = version; at < SAVE_VERSION; at += 1) {
    const step = SAVE_MIGRATIONS[at];
    if (!step) return { ok: false, error: "unsupported save version" };
    raw = step(raw);
  }
  const { best, bestTier, games, book, catalysts } = raw;
  if (!isCount(best)) return { ok: false, error: "best must be a whole number >= 0" };
  if (!isCount(bestTier, TOP_TIER)) return { ok: false, error: "bestTier is out of range" };
  if (!isCount(games)) return { ok: false, error: "games must be a whole number >= 0" };
  if (!isCount(book, BOOK_MASK)) return { ok: false, error: "book is out of range" };
  if (!isCount(catalysts)) return { ok: false, error: "catalysts must be a whole number >= 0" };
  return { ok: true, value: { version: SAVE_VERSION, best, bestTier, games, book, catalysts } };
};

/** Folds a finished (or abandoned) game into the profile. */
export const recordGame = (save: Save, state: State): Save => ({
  ...save,
  best: Math.max(save.best, state.score),
  bestTier: Math.max(save.bestTier, state.top),
  games: save.games + 1,
  book: save.book | state.discovered,
  catalysts: save.catalysts + state.catalysts,
});

/** Merges two profiles of the same player (local and cloud): nothing earned is ever lost. */
export const mergeSaves = (a: Save, b: Save): Save => ({
  version: SAVE_VERSION,
  best: Math.max(a.best, b.best),
  bestTier: Math.max(a.bestTier, b.bestTier),
  games: Math.max(a.games, b.games),
  book: a.book | b.book,
  catalysts: Math.max(a.catalysts, b.catalysts),
});

/** The tiers whose bit is set in a book or discovery mask, ascending. */
export const bookTiers = (mask: number): number[] =>
  Array.from({ length: ELEMENT_COUNT }, (_, tier) => tier).filter(
    (tier) => (mask & (1 << tier)) !== 0,
  );

/** Tiers this game has discovered that the profile's book does not hold yet. */
export const newDiscoveries = (save: Save, state: State): number[] =>
  bookTiers(state.discovered & ~save.book);
