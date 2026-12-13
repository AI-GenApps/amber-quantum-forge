import {
  decodeInts,
  isUtcDate,
  MAX_ENCODED_LENGTH,
  type SaveResult,
} from "@web-games/arcade-contract";
import { MAX_TIER, type Save, type SavedRun } from "./types";

/** Bump when `Save` changes and add the step to `MIGRATIONS`. */
export const SAVE_VERSION = 2;
export const MAX_DAILY_ENTRIES = 60;
const LIMIT = 1e12;

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  bestScore: 0,
  bestTier: 0,
  gamesPlayed: 0,
  totalSwipes: 0,
  daily: {},
  run: null,
});

type Raw = Record<string, unknown>;

/** Each step turns a save of version N (the key) into version N+1; it may assume only an object. */
export const MIGRATIONS: Readonly<Record<number, (raw: Raw) => Raw>> = {
  // v1 (the first scaffold) only kept one best number.
  1: (raw) => ({ ...emptySave(), version: 2, bestScore: raw.best }),
};

const isCount = (value: unknown, max = LIMIT): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;

const parseRun = (value: unknown): SaveResult<SavedRun | null> => {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "bad run" };
  const { seed, moves } = value as Raw;
  if (!isCount(seed, 0xffffffff) || typeof moves !== "string") {
    return { ok: false, error: "run needs a seed and an encoded move string" };
  }
  if (moves.length > MAX_ENCODED_LENGTH || decodeInts(moves) === null) {
    return { ok: false, error: "run moves are not an encoded move list" };
  }
  return { ok: true, value: { seed, moves } };
};

const parseDaily = (value: unknown): SaveResult<Record<string, number>> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, error: "daily must be an object" };
  }
  const entries = Object.entries(value);
  for (const [date, score] of entries) {
    if (!isUtcDate(date) || !isCount(score)) return { ok: false, error: "bad daily entry" };
  }
  entries.sort(([a], [b]) => (a < b ? 1 : -1));
  return { ok: true, value: Object.fromEntries(entries.slice(0, MAX_DAILY_ENTRIES)) };
};

/** Checks the shape of (and migrates) untrusted data; never throws. `validateSave` adds the run check. */
export const parseSave = (input: unknown): SaveResult<Save> => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "save must be an object" };
  }
  let raw = input as Raw;
  if (!Number.isInteger(raw.version) || (raw.version as number) < 1) {
    return { ok: false, error: "save has no version" };
  }
  if ((raw.version as number) > SAVE_VERSION)
    return { ok: false, error: "save is from a newer version" };
  while (raw.version !== SAVE_VERSION)
    raw = (MIGRATIONS[raw.version as number] as (r: Raw) => Raw)(raw);

  if (!isCount(raw.bestScore)) return { ok: false, error: "bestScore must be an integer >= 0" };
  if (!isCount(raw.bestTier, MAX_TIER)) return { ok: false, error: "bestTier out of range" };
  if (!isCount(raw.gamesPlayed)) return { ok: false, error: "gamesPlayed must be an integer >= 0" };
  if (!isCount(raw.totalSwipes)) return { ok: false, error: "totalSwipes must be an integer >= 0" };
  const daily = parseDaily(raw.daily);
  if (!daily.ok) return daily;
  const run = parseRun(raw.run);
  if (!run.ok) return run;
  return {
    ok: true,
    value: {
      version: SAVE_VERSION,
      bestScore: raw.bestScore,
      bestTier: raw.bestTier,
      gamesPlayed: raw.gamesPlayed,
      totalSwipes: raw.totalSwipes,
      daily: daily.value,
      run: run.value,
    },
  };
};
