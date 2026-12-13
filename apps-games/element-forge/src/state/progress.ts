import { core, type ForgeEvent, newDiscoveries, recordGame } from "@web-games/element-forge-core";
import { streakStep } from "@web-games/kit";
import { newSession, restoreSession, type Session, savedRunOf, sessionOver } from "./session";
import type { AppSave, DailyRecord, Streak } from "./types";

/** The UTC calendar date of a moment: the day key of the daily board and the leaderboard. */
export const utcToday = (now: Date): string => now.toISOString().slice(0, 10);

/** Today's attempt at the daily board, or null when there is none yet. */
export const dailyOf = (save: AppSave, today: string): DailyRecord | null =>
  save.daily && save.daily.date === today ? save.daily : null;

export type DailyState = "new" | "playing" | "done";

export const dailyState = (save: AppSave, today: string): DailyState => {
  const record = dailyOf(save, today);
  if (!record) return "new";
  return record.status === "playing" ? "playing" : "done";
};

/** The streak a player has right now: it lapses when a whole day was skipped. */
export const currentStreak = (streak: Streak, today: string): number => {
  if (streak.last === null) return 0;
  const step = streakStep(streak.last, today);
  return step === "same-day" || step === "next-day" ? streak.count : 0;
};

const bump = (streak: Streak, date: string): Streak => {
  const step = streak.last === null ? "gap" : streakStep(streak.last, date);
  if (step === "same-day") return streak;
  const count = step === "next-day" ? streak.count + 1 : 1;
  return { last: date, count, best: Math.max(streak.best, count) };
};

/** Starts (or returns the stored) daily attempt. A day's board can only be started once. */
export const startDaily = (save: AppSave, today: string): AppSave => {
  if (dailyOf(save, today)) return save;
  const session = newSession("daily", core.dailySeed(today), today);
  const record: DailyRecord = {
    date: today,
    run: savedRunOf(session),
    status: "playing",
    score: 0,
    tier: 0,
    moveCount: 0,
  };
  return { ...save, daily: record };
};

/** Starts a classic game, first counting the one in progress (if any) as played. */
export const startClassic = (save: AppSave, seed: number): AppSave => {
  const ended = endClassic(save);
  return { ...ended, classic: savedRunOf(newSession("classic", seed)) };
};

/** Counts the stored classic game as played and clears it. */
export const endClassic = (save: AppSave): AppSave => {
  if (!save.classic) return save;
  const session = restoreSession("classic", null, save.classic);
  return { ...save, classic: null, profile: recordGame(save.profile, session.run.state) };
};

const settle = (save: AppSave, session: Session, how: "finished" | "gave-up"): AppSave => {
  const { state } = session.run;
  if (session.mode === "classic") {
    return { ...save, classic: null, profile: recordGame(save.profile, state) };
  }
  const date = session.date ?? "";
  const record: DailyRecord = {
    date,
    run: savedRunOf(session),
    status: how,
    score: state.score,
    tier: state.top,
    moveCount: session.run.moves.length,
  };
  return {
    ...save,
    daily: record,
    profile: recordGame(save.profile, state),
    streak: bump(save.streak, date),
    stats: {
      ...save.stats,
      dailiesPlayed: save.stats.dailiesPlayed + 1,
      dailyBest: Math.max(save.stats.dailyBest, state.score),
    },
  };
};

/** Writes the state after a swipe: the run, the counters, the book, and the end of the game. */
export const commitMove = (
  save: AppSave,
  session: Session,
  events: readonly ForgeEvent[],
): AppSave => {
  const { state } = session.run;
  const merges = events.filter((event) => event.type === "merge").length;
  const wins = events.some((event) => event.type === "win") ? 1 : 0;
  let next: AppSave = {
    ...save,
    profile: { ...save.profile, book: save.profile.book | state.discovered },
    stats: {
      ...save.stats,
      moves: save.stats.moves + 1,
      merges: save.stats.merges + merges,
      wins: save.stats.wins + wins,
    },
  };
  if (session.mode === "classic") next = { ...next, classic: savedRunOf(session) };
  else if (next.daily) next = { ...next, daily: { ...next.daily, run: savedRunOf(session) } };
  return sessionOver(session) ? settle(next, session, "finished") : next;
};

/** Writes the state after an undo. */
export const commitUndo = (save: AppSave, session: Session): AppSave => {
  if (session.mode === "classic") return { ...save, classic: savedRunOf(session) };
  return save.daily ? { ...save, daily: { ...save.daily, run: savedRunOf(session) } } : save;
};

/** Ends the game early: the score counts, and a daily board is used up. */
export const giveUp = (save: AppSave, session: Session): AppSave =>
  settle(save, session, "gave-up");

/** Tiers a state has found that the profile's book did not hold yet. */
export const freshTiers = (save: AppSave, session: Session): number[] =>
  newDiscoveries(save.profile, session.run.state);
