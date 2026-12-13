import { IllegalMoveError } from "@web-games/arcade-contract";
import {
  canUndo,
  core,
  type ForgeEvent,
  isOver,
  type Move,
  playMove,
  type Run,
  startRun,
  UNDO_LIMIT,
  undoMove,
} from "@web-games/element-forge-core";
import type { SavedRun } from "./types";

export type Mode = "classic" | "daily";

/** Undos per game: the daily board has none, so a reload can never be used to retry a move. */
export const undosFor = (mode: Mode): number => (mode === "daily" ? 0 : UNDO_LIMIT);

/** A game being played: the mode, the UTC date of a daily board, and the core's `Run`. */
export interface Session {
  readonly mode: Mode;
  readonly date: string | null;
  readonly run: Run;
}

export const newSession = (mode: Mode, seed: number, date: string | null = null): Session => ({
  mode,
  date,
  run: startRun(seed, undosFor(mode)),
});

/** Rebuilds a session by replaying the stored moves. The last few boards come back for undo too. */
export const restoreSession = (mode: Mode, date: string | null, saved: SavedRun): Session => {
  const decoded = core.decodeMoves(saved.moves);
  let run = startRun(saved.seed, saved.undosLeft);
  if (decoded.ok) {
    for (const move of decoded.moves) run = playMove(run, move).run;
  }
  return { mode, date, run };
};

export const savedRunOf = (session: Session): SavedRun => ({
  seed: session.run.seed,
  moves: core.encodeMoves(session.run.moves),
  undosLeft: session.run.undosLeft,
});

export const sessionOver = (session: Session): boolean => isOver(session.run.state);

export interface MoveResult {
  readonly session: Session;
  readonly events: readonly ForgeEvent[];
}

/** Plays a swipe, or returns null when nothing slides that way (or the game is over). */
export const tryMove = (session: Session, move: Move): MoveResult | null => {
  if (sessionOver(session)) return null;
  try {
    const { run, events } = playMove(session.run, move);
    return { session: { ...session, run }, events };
  } catch (error) {
    if (error instanceof IllegalMoveError) return null;
    throw error;
  }
};

export const sessionCanUndo = (session: Session): boolean =>
  !sessionOver(session) && canUndo(session.run);

/** Steps back one move, or null when no undo is left. */
export const tryUndo = (session: Session): Session | null => {
  if (!sessionCanUndo(session)) return null;
  const run = undoMove(session.run);
  return run ? { ...session, run } : null;
};
