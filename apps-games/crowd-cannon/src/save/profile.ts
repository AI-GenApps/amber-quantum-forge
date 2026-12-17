import { emptySave, type Save, validateSave } from "@web-games/crowd-cannon-core";
import type { SaveSchema } from "@web-games/kit";

/** Interface preferences that are not part of the core save (the core keeps sound, music, haptics, motion). */
export interface Prefs {
  readonly highContrast: boolean;
  readonly leftHanded: boolean;
  /** True once the first-run intro was seen. */
  readonly onboarded: boolean;
}

/**
 * Today's scored daily attempt. The one try that counts begins the moment the battle starts, so a
 * run that is abandoned still uses it; `moves` is the encoded input log of a finished run (the
 * online milestone submits it).
 */
export interface DailyAttempt {
  readonly date: string;
  readonly status: "playing" | "done";
  readonly won: boolean;
  readonly score: number;
  readonly stars: number;
  readonly moves: string;
  /** What the win paid (absent on a lost try and on attempts saved before this was recorded). */
  readonly coins?: number;
  readonly gems?: number;
}

/** Everything the app stores for the player, in one save slot. `progress` is the core's own save. */
export interface Profile {
  readonly progress: Save;
  readonly prefs: Prefs;
  readonly daily: DailyAttempt | null;
}

const PROFILE_VERSION = 1;
export const PROFILE_KEY = "crowd-cannon.profile";

const defaultPrefs = (): Prefs => ({
  highContrast: false,
  leftHanded: false,
  onboarded: false,
});

export const defaultProfile = (): Profile => ({
  progress: emptySave(),
  prefs: defaultPrefs(),
  daily: null,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const whole = (value: unknown, max: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;

const parseDaily = (value: unknown): DailyAttempt | null => {
  if (!isObject(value)) return null;
  const score = whole(value.score, 1_000_000_000);
  const stars = whole(value.stars, 3);
  if (score === null || stars === null) return null;
  if (typeof value.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return null;
  if (value.status !== "playing" && value.status !== "done") return null;
  if (typeof value.won !== "boolean" || typeof value.moves !== "string") return null;
  if (value.moves.length > 20_000) return null;
  const coins = whole(value.coins, 1_000_000);
  const gems = whole(value.gems, 1_000_000);
  return {
    date: value.date,
    status: value.status,
    won: value.won,
    score,
    stars,
    moves: value.moves,
    ...(coins !== null ? { coins } : {}),
    ...(gems !== null ? { gems } : {}),
  };
};

const parsePrefs = (value: unknown): Prefs => {
  const source = isObject(value) ? value : {};
  return {
    highContrast: source.highContrast === true,
    leftHanded: source.leftHanded === true,
    onboarded: source.onboarded === true,
  };
};

/** Checks stored data: a bad daily attempt or prefs record is dropped, a bad progress save rejects all. */
export const parseProfile = (data: unknown): Profile | null => {
  if (!isObject(data)) return null;
  const progress = validateSave(data.progress);
  if (!progress.ok) return null;
  return { progress: progress.value, prefs: parsePrefs(data.prefs), daily: parseDaily(data.daily) };
};

export const profileSchema: SaveSchema<Profile> = {
  key: PROFILE_KEY,
  version: PROFILE_VERSION,
  defaults: defaultProfile,
  parse: parseProfile,
};
