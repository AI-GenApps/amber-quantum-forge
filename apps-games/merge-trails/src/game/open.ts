import { dailySeed, levelSeed, type Options } from "@web-games/merge-trails-core";
import type { GameParams } from "../app/routes";
import { isFinished, restoreSession, type Session, startSession } from "../model/session";
import { attemptOn, dailyStatus } from "../save/persist";
import type { Profile } from "../save/profile";

export interface Opened {
  readonly session: Session;
  /** True when the session was started now rather than resumed from storage. */
  readonly fresh: boolean;
}

export interface OpenContext {
  readonly profile: Profile;
  /** The UTC date of the daily board that is open now. */
  readonly today: string;
  /** A new seed for an endless run. */
  readonly newSeed: () => number;
}

const resumed = (session: Session | null): Opened | null =>
  session && !isFinished(session) ? { session, fresh: false } : null;

/** Options of a fresh game of the given kind. */
export const optionsFor = (params: GameParams): Options | null => {
  if (params.kind === "level") return { mode: "level", level: params.level };
  if (params.kind === "endless") return { mode: "endless", size: params.size };
  if (params.kind === "daily") return { mode: "daily" };
  return null;
};

/** A fresh session (restart, retry, new endless run). Never the daily board: that is one attempt. */
export const freshSession = (params: GameParams, newSeed: () => number): Session | null => {
  if (params.kind === "level") {
    return startSession({ mode: "level", level: params.level }, levelSeed(params.level));
  }
  if (params.kind === "endless") {
    return startSession({ mode: "endless", size: params.size }, newSeed());
  }
  return null;
};

/**
 * The session a game screen starts with: today's daily attempt, the stored run for "continue" or
 * the same level, otherwise a new game. Null when nothing can be opened (a finished daily).
 */
export const openSession = (params: GameParams, context: OpenContext): Opened | null => {
  const { profile, today } = context;
  if (params.kind === "resume") return profile.run ? resumed(restoreSession(profile.run)) : null;
  if (params.kind === "daily") {
    const status = dailyStatus(profile, today);
    if (status === "done") return null;
    const attempt = attemptOn(profile, today);
    const back = status === "playing" && attempt ? resumed(restoreSession(attempt.snapshot)) : null;
    if (back) return back;
    return { session: startSession({ mode: "daily" }, dailySeed(today), today), fresh: true };
  }
  const run = profile.run;
  if (
    params.kind === "level" &&
    run &&
    run.options.mode === "level" &&
    run.options.level === params.level
  ) {
    const same = resumed(restoreSession(run));
    if (same) return same;
  }
  const session = freshSession(params, context.newSeed);
  return session ? { session, fresh: true } : null;
};
