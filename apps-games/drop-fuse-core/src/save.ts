import { isUtcDate, type SaveResult } from "@web-games/arcade-contract";
import { MAX_CHAIN, MAX_TIER } from "./constants";
import { decodeMoves } from "./moves";
import { replay } from "./replay";
import type { CurrentGame, DailyRecord, Save } from "./types";

/**
 * Version 1 was the B1 scaffold (`{ version, best }`). Version 2 is the real save. A change to the
 * shape bumps this number and adds the step from the old version to `SAVE_MIGRATIONS`.
 */
export const SAVE_VERSION = 2;

const MAX_SCORE = 1_000_000_000;

type Raw = Record<string, unknown>;
/** Turns a save of version N into one of version N + 1 (still untrusted: validated afterwards). */
export type SaveMigration = (raw: Raw) => Raw;

export const SAVE_MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: (raw) => ({
    version: 2,
    bestScore: raw.best,
    highestTier: 0,
    longestChain: 0,
    gamesPlayed: 0,
    daily: null,
    current: null,
  }),
};

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  bestScore: 0,
  highestTier: 0,
  longestChain: 0,
  gamesPlayed: 0,
  daily: null,
  current: null,
});

const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isCount = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;

/** Applies every migration from the save's version up to `SAVE_VERSION`. */
export const migrateSave = (input: unknown): SaveResult<Raw> => {
  if (!isRecord(input)) return { ok: false, error: "save must be an object" };
  let raw: Raw = input;
  let version = raw.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "save version must be a positive integer" };
  }
  if (version > SAVE_VERSION) return { ok: false, error: "save is from a newer version" };
  while (version < SAVE_VERSION) {
    const step = SAVE_MIGRATIONS[version];
    /* v8 ignore next */
    if (step === undefined) return { ok: false, error: `no migration from version ${version}` };
    raw = step(raw);
    version += 1;
  }
  return { ok: true, value: raw };
};

const parseDaily = (value: unknown): DailyRecord | null | undefined => {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { date, score, best } = value;
  if (!isUtcDate(date) || !isCount(score, MAX_SCORE) || !isCount(best, MAX_TIER)) return undefined;
  return { date, score, best };
};

/** A game in progress is kept only when its moves replay legally and the game is not over yet. */
const parseCurrent = (value: unknown): CurrentGame | null | undefined => {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { seed, moves } = value;
  if (!isCount(seed, 0xffffffff) || typeof moves !== "string") return undefined;
  const decoded = decodeMoves(moves);
  if (!decoded.ok) return undefined;
  const result = replay(seed, decoded.moves);
  if (!result.valid) return undefined;
  return result.finished ? null : { seed, moves };
};

/** Checks (and migrates) untrusted data. Unknown fields are dropped. Never throws. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  const migrated = migrateSave(input);
  if (!migrated.ok) return migrated;
  const raw = migrated.value;
  const { bestScore, highestTier, longestChain, gamesPlayed } = raw;
  if (!isCount(bestScore, MAX_SCORE)) return { ok: false, error: "bestScore is not valid" };
  if (!isCount(highestTier, MAX_TIER)) return { ok: false, error: "highestTier is not valid" };
  if (!isCount(longestChain, MAX_CHAIN)) return { ok: false, error: "longestChain is not valid" };
  if (!isCount(gamesPlayed, MAX_SCORE)) return { ok: false, error: "gamesPlayed is not valid" };
  const daily = parseDaily(raw.daily);
  if (daily === undefined) return { ok: false, error: "daily is not valid" };
  const current = parseCurrent(raw.current);
  if (current === undefined) return { ok: false, error: "current is not valid" };
  return {
    ok: true,
    value: {
      version: SAVE_VERSION,
      bestScore,
      highestTier,
      longestChain,
      gamesPlayed,
      daily,
      current,
    },
  };
};
