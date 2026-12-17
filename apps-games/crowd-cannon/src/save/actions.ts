import {
  type BuildingId,
  buyBuilding,
  buyChampion,
  buySkin,
  buyTrack,
  completeDaily,
  completeLevel,
  equipChampion,
  equipSkin,
  highestCleared,
  LEVEL_COUNT,
  type Purchase,
  type Save,
  type TrackId,
} from "@web-games/crowd-cannon-core";
import type { DailyAttempt, Prefs, Profile } from "./profile";

/** The daily challenge opens when this level has been cleared. */
export const DAILY_UNLOCK_LEVEL = 5;

/** Pure changes of the profile: screens call these through `services.update`, tests call them directly. */
export type Outcome =
  | { readonly ok: true; readonly profile: Profile }
  | { readonly ok: false; readonly error: string };

const withProgress = (profile: Profile, progress: Save): Profile => ({ ...profile, progress });

const fromPurchase = (profile: Profile, purchase: Purchase): Outcome =>
  purchase.ok
    ? { ok: true, profile: withProgress(profile, purchase.save) }
    : { ok: false, error: purchase.error };

export const upgradeTrack = (profile: Profile, track: TrackId): Outcome =>
  fromPurchase(profile, buyTrack(profile.progress, track));

export const buildBuilding = (profile: Profile, id: BuildingId): Outcome =>
  fromPurchase(profile, buyBuilding(profile.progress, id));

export const recruitChampion = (profile: Profile, champion: number): Outcome =>
  fromPurchase(profile, buyChampion(profile.progress, champion));

export const chooseChampion = (profile: Profile, champion: number): Outcome =>
  fromPurchase(profile, equipChampion(profile.progress, champion));

export const unlockSkin = (profile: Profile, skin: number): Outcome =>
  fromPurchase(profile, buySkin(profile.progress, skin));

export const chooseSkin = (profile: Profile, skin: number): Outcome =>
  fromPurchase(profile, equipSkin(profile.progress, skin));

export interface Reward {
  readonly profile: Profile;
  readonly coins: number;
  readonly gems: number;
}

/** Records a won campaign level: stars, best score, coins and gems; the profile and what was paid. */
export const winLevel = (profile: Profile, level: number, stars: number, score: number): Reward => {
  const before = profile.progress;
  const progress = completeLevel(before, level, stars, score);
  return {
    profile: withProgress(profile, progress),
    coins: progress.coins - before.coins,
    gems: progress.gems - before.gems,
  };
};

export type DailyState = "locked" | "ready" | "playing" | "done";

const dailyUnlocked = (profile: Profile): boolean =>
  highestCleared(profile.progress) >= DAILY_UNLOCK_LEVEL;

/** Today's attempt, only when it belongs to `today`. */
export const attemptOn = (profile: Profile, today: string): DailyAttempt | null =>
  profile.daily !== null && profile.daily.date === today ? profile.daily : null;

export const dailyState = (profile: Profile, today: string): DailyState => {
  if (!dailyUnlocked(profile)) return "locked";
  const attempt = attemptOn(profile, today);
  if (attempt === null) return "ready";
  return attempt.status === "done" ? "done" : "playing";
};

/** The one try that counts starts now: leaving the battle early forfeits it. */
export const beginDaily = (profile: Profile, date: string): Profile => ({
  ...profile,
  daily: { date, status: "playing", won: false, score: 0, stars: 0, moves: "" },
});

export interface DailyRun {
  readonly won: boolean;
  readonly score: number;
  readonly stars: number;
  readonly moves: string;
}

/** Closes today's scored attempt; a win also pays the daily reward and moves the streak. */
export const finishDaily = (profile: Profile, date: string, run: DailyRun): Reward => {
  const before = profile.progress;
  const progress = run.won ? completeDaily(before, date, run.score) : before;
  const coins = progress.coins - before.coins;
  const gems = progress.gems - before.gems;
  const daily: DailyAttempt = {
    date,
    status: "done",
    ...run,
    ...(run.won ? { coins, gems } : {}),
  };
  return { profile: { ...withProgress(profile, progress), daily }, coins, gems };
};

export type SettingKey =
  | "sound"
  | "music"
  | "haptics"
  | "reducedMotion"
  | "highContrast"
  | "leftHanded";

export interface UiSettings {
  readonly sound: boolean;
  readonly music: boolean;
  readonly haptics: boolean;
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
  readonly leftHanded: boolean;
}

export const settingsOf = (profile: Profile): UiSettings => ({
  ...profile.progress.settings,
  highContrast: profile.prefs.highContrast,
  leftHanded: profile.prefs.leftHanded,
});

export const setSetting = (profile: Profile, key: SettingKey, value: boolean): Profile => {
  if (key === "highContrast" || key === "leftHanded") {
    return { ...profile, prefs: { ...profile.prefs, [key]: value } };
  }
  const settings = { ...profile.progress.settings, [key]: value };
  return withProgress(profile, { ...profile.progress, settings });
};

export const markOnboarded = (profile: Profile): Profile => ({
  ...profile,
  prefs: { ...profile.prefs, onboarded: true } satisfies Prefs,
});

/** The level the Play button opens: the first one not cleared yet (the last when all are). */
export const nextLevelOf = (progress: Save): number =>
  Math.min(LEVEL_COUNT, highestClearedRun(progress) + 1);

/** How many levels in a row from level 1 are cleared. */
const highestClearedRun = (progress: Save): number => {
  let run = 0;
  while (run < LEVEL_COUNT && (progress.stars[run] as number) > 0) run += 1;
  return run;
};
