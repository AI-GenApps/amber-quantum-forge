import type { Profile } from "./profile";

export type DailyStatus =
  | { readonly kind: "ready" }
  | { readonly kind: "playing"; readonly moves: number }
  | { readonly kind: "done"; readonly score: number; readonly best: number };

/**
 * The one-attempt rule: a board that was played to the end today is done; an unfinished one
 * resumes; otherwise a new attempt may start.
 */
export const dailyStatus = (profile: Profile, today: string): DailyStatus => {
  const { daily } = profile.save;
  if (daily !== null && daily.date === today) {
    return { kind: "done", score: daily.score, best: daily.best };
  }
  const run = profile.app.dailyRun;
  if (run !== null && run.date === today) {
    return { kind: "playing", moves: run.moves.length };
  }
  return { kind: "ready" };
};

/** Current streak as shown to the player: it lapses when a whole day was missed. */
export const liveStreak = (profile: Profile, today: string): number => {
  const { last, count } = profile.app.streak;
  if (last === null) return 0;
  const gap = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86_400_000;
  return gap <= 1 ? count : 0;
};
