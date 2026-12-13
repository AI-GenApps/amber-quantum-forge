import { emptySave, encodeMoves } from "@web-games/drop-fuse-core";
import { streakStep } from "@web-games/kit";
import type { Run } from "../game/run";
import type { AppData, Profile, Streak } from "./profile";
import { defaultApp, freshSession } from "./profile";

export interface RunSummary {
  readonly mode: Run["mode"];
  readonly date: string | null;
  readonly seed: number;
  readonly moves: readonly number[];
  readonly score: number;
  readonly highest: number;
  readonly bestChain: number;
  readonly won: boolean;
}

export const summaryOf = (run: Run): RunSummary => ({
  mode: run.mode,
  date: run.date,
  seed: run.seed,
  moves: run.moves,
  score: run.state.score,
  highest: run.state.highest,
  bestChain: run.state.bestChain,
  won: run.state.won,
});

/** Writes a game in progress: classic into the core save, the daily into the app data. */
export const keepRun = (profile: Profile, run: Run): Profile => {
  const moves = encodeMoves(run.moves);
  if (run.mode === "classic") {
    return {
      save: { ...profile.save, current: { seed: run.seed, moves } },
      app: { ...profile.app, classic: run.session },
    };
  }
  return {
    save: profile.save,
    app: {
      ...profile.app,
      dailyRun: { date: run.date as string, moves },
      daily: run.session,
    },
  };
};

const nextStreak = (streak: Streak, date: string): Streak => {
  if (streak.last === null) return { count: 1, best: Math.max(1, streak.best), last: date };
  const step = streakStep(streak.last, date);
  if (step === "same-day" || step === "clock-went-back") return streak;
  const count = step === "next-day" ? streak.count + 1 : 1;
  return { count, best: Math.max(streak.best, count), last: date };
};

/**
 * Ends a game: statistics are updated, the game in progress is dropped and, for a daily, the
 * result and the streak are recorded. An empty game (no move played) counts for nothing.
 */
export const finishRun = (profile: Profile, run: Run): Profile => {
  const played = run.moves.length > 0;
  const { save, app } = profile;
  const stats = played
    ? {
        bestScore: Math.max(save.bestScore, run.state.score),
        highestTier: Math.max(save.highestTier, run.state.highest),
        longestChain: Math.max(save.longestChain, run.state.bestChain),
        gamesPlayed: save.gamesPlayed + 1,
      }
    : {};
  if (run.mode === "classic") {
    return {
      save: { ...save, ...stats, current: null },
      app: { ...app, classic: freshSession() },
    };
  }
  const date = run.date as string;
  const record = { date, score: run.state.score, best: run.state.highest };
  const nextApp: AppData = {
    ...app,
    dailyRun: null,
    daily: freshSession(),
    streak: played ? nextStreak(app.streak, date) : app.streak,
    dailiesPlayed: played ? app.dailiesPlayed + 1 : app.dailiesPlayed,
  };
  return {
    save: { ...save, ...stats, daily: played ? record : save.daily, current: save.current },
    app: nextApp,
  };
};

export const markOnboarded = (profile: Profile): Profile =>
  profile.app.onboarded ? profile : { ...profile, app: { ...profile.app, onboarded: true } };

/** Wipes progress but keeps the player past onboarding. */
export const resetProgress = (): Profile => ({
  save: emptySave(),
  app: { ...defaultApp(), onboarded: true },
});
