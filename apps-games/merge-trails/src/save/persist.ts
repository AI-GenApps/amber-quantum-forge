import { recordDaily, recordEndless, recordLevel } from "@web-games/merge-trails-core";
import { finalState, isFinished, type Session, snapshotOf, stateOfSession } from "../model/session";
import type { DailyAttempt, Profile } from "./profile";

export type DailyStatus = "available" | "playing" | "done";

/** The daily rule: one attempt per UTC date. Also done when a synced save says today was played. */
export const dailyStatus = (profile: Profile, today: string): DailyStatus => {
  const attempt = profile.daily;
  if (attempt && attempt.date === today) return attempt.done ? "done" : "playing";
  return profile.progress.daily.lastDate === today ? "done" : "available";
};

/** Today's attempt in the profile, only when it belongs to `today`. */
export const attemptOn = (profile: Profile, today: string): DailyAttempt | null =>
  profile.daily && profile.daily.date === today ? profile.daily : null;

const attemptOf = (session: Session, done: boolean): DailyAttempt => {
  const state = finalState(session);
  return {
    date: session.date,
    snapshot: snapshotOf(session),
    done,
    score: state.score,
    best: state.best,
    moves: state.moves,
  };
};

/** Stores a session after a move: the run slot, or today's daily attempt; records it when it ended. */
export const saveSession = (profile: Profile, session: Session): Profile => {
  const mode = stateOfSession(session).mode;
  const finished = isFinished(session);
  if (mode === "daily") {
    const progress = finished
      ? recordDaily(profile.progress, session.date, finalState(session))
      : profile.progress;
    return { ...profile, progress, daily: attemptOf(session, finished) };
  }
  if (mode === "level") {
    const won = stateOfSession(session).status === "won";
    return {
      ...profile,
      progress: won ? recordLevel(profile.progress, stateOfSession(session)) : profile.progress,
      // A lost level stays stored until the player leaves, so the last move can still be undone.
      run: won ? null : snapshotOf(session),
    };
  }
  return {
    ...profile,
    progress: finished ? recordEndless(profile.progress, finalState(session)) : profile.progress,
    run: finished ? null : snapshotOf(session),
  };
};

/** Forgets a stored run (the player left a finished level or chose to start again). */
export const clearRun = (profile: Profile): Profile =>
  profile.run === null ? profile : { ...profile, run: null };
