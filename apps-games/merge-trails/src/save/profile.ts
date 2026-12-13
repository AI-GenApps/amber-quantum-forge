import type { SaveSchema } from "@web-games/kit";
import {
  emptySave,
  isLevelId,
  type Options,
  type Save,
  validateSave,
} from "@web-games/merge-trails-core";
import type { Snapshot } from "../model/session";

/** Today's daily board: one attempt per UTC day, resumable until it ends. */
export interface DailyAttempt {
  readonly date: string;
  readonly snapshot: Snapshot;
  readonly done: boolean;
  readonly score: number;
  readonly best: number;
  readonly moves: number;
}

/** Everything the app stores for the player, one save slot. `progress` is the core's own save. */
export interface Profile {
  readonly progress: Save;
  /** The level or endless attempt in progress (a daily lives in `daily`). */
  readonly run: Snapshot | null;
  readonly daily: DailyAttempt | null;
  readonly onboarded: boolean;
  readonly colourBlind: boolean;
}

export const PROFILE_VERSION = 1;
export const PROFILE_KEY = "merge-trails.profile";

export const defaultProfile = (): Profile => ({
  progress: emptySave(),
  run: null,
  daily: null,
  onboarded: false,
  colourBlind: false,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const whole = (value: unknown, max: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;

const parseOptions = (value: unknown): Options | null => {
  if (!isObject(value)) return null;
  if (value.mode === "daily") return { mode: "daily" };
  if (value.mode === "level") {
    return isLevelId(value.level) ? { mode: "level", level: value.level } : null;
  }
  if (value.mode === "endless") {
    return value.size === 4 || value.size === 5 ? { mode: "endless", size: value.size } : null;
  }
  return null;
};

export const parseSnapshot = (value: unknown): Snapshot | null => {
  if (!isObject(value)) return null;
  const options = parseOptions(value.options);
  const seed = whole(value.seed, 0xffffffff);
  const undosUsed = whole(value.undosUsed, 1000);
  if (!options || seed === null || undosUsed === null) return null;
  if (typeof value.moves !== "string" || value.moves.length > 20_000) return null;
  if (typeof value.date !== "string" || typeof value.ended !== "boolean") return null;
  return { options, seed, moves: value.moves, undosUsed, date: value.date, ended: value.ended };
};

const parseDaily = (value: unknown): DailyAttempt | null => {
  if (!isObject(value)) return null;
  const snapshot = parseSnapshot(value.snapshot);
  const score = whole(value.score, 1_000_000_000);
  const best = whole(value.best, 12);
  const moves = whole(value.moves, 20_000);
  if (!snapshot || score === null || best === null || moves === null) return null;
  if (typeof value.date !== "string" || typeof value.done !== "boolean") return null;
  return { date: value.date, snapshot, done: value.done, score, best, moves };
};

/** Checks stored data; a bad run or daily attempt is dropped, a bad progress record rejects all. */
export const parseProfile = (data: unknown): Profile | null => {
  if (!isObject(data)) return null;
  const progress = validateSave(data.progress);
  if (!progress.ok) return null;
  return {
    progress: progress.value,
    run: parseSnapshot(data.run),
    daily: parseDaily(data.daily),
    onboarded: data.onboarded === true,
    colourBlind: data.colourBlind === true,
  };
};

export const profileSchema: SaveSchema<Profile> = {
  key: PROFILE_KEY,
  version: PROFILE_VERSION,
  defaults: defaultProfile,
  parse: parseProfile,
};
