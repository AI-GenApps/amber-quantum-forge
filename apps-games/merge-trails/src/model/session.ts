import { IllegalMoveError } from "@web-games/arcade-contract";
import {
  applyMove,
  canUndo,
  canUndoIn,
  decodeMoves,
  encodeMoves,
  type History,
  isOver,
  type Move,
  newGame,
  type Options,
  pushHistory,
  type State,
  startHistory,
  type TrailEvent,
  undo,
} from "@web-games/merge-trails-core";

/** Undos a player may use per attempt (campaign and endless; the daily board has none). */
export const UNDO_LIMIT = 5;

/** One attempt at a level, an endless run or the daily board. Plain data, replayable from `moves`. */
export interface Session {
  readonly options: Options;
  readonly seed: number;
  readonly history: History;
  readonly undosUsed: number;
  /** The UTC date of a daily board, "" otherwise. */
  readonly date: string;
  /** The player ended the run on purpose (the score so far stands). */
  readonly ended: boolean;
}

/** What is stored to resume a session after a reload. */
export interface Snapshot {
  readonly options: Options;
  readonly seed: number;
  readonly moves: string;
  readonly undosUsed: number;
  readonly date: string;
  readonly ended: boolean;
}

export const startSession = (options: Options, seed: number, date = ""): Session => ({
  options,
  seed,
  history: startHistory(newGame(seed, options)),
  undosUsed: 0,
  date,
  ended: false,
});

export const stateOfSession = (session: Session): State => session.history.present;

export const isFinished = (session: Session): boolean =>
  session.ended || isOver(session.history.present);

/** The state as it counts for records: an ended run counts as stuck, so its score is recorded. */
export const finalState = (session: Session): State => {
  const state = session.history.present;
  return session.ended && state.status === "playing" ? { ...state, status: "stuck" } : state;
};

export interface Step {
  readonly session: Session;
  readonly events: readonly TrailEvent[];
}

/** Plays a swipe; null when it is illegal (changes nothing) or the session is over. */
export const play = (session: Session, move: Move): Step | null => {
  if (isFinished(session)) return null;
  try {
    const result = applyMove(session.history.present, move);
    return {
      session: { ...session, history: pushHistory(session.history, move, result.state) },
      events: result.events,
    };
  } catch (error) {
    if (error instanceof IllegalMoveError) return null;
    throw error;
  }
};

export const undosLeft = (session: Session): number =>
  canUndoIn(session.history.present) ? Math.max(0, UNDO_LIMIT - session.undosUsed) : 0;

/** A lost level may still be undone (the move that got you stuck); a won one or a daily board not. */
export const canUndoNow = (session: Session): boolean =>
  !session.ended &&
  (session.options.mode === "level" || session.history.present.status === "playing") &&
  session.history.present.status !== "won" &&
  canUndo(session.history) &&
  undosLeft(session) > 0;

export const undoMove = (session: Session): Session => {
  if (!canUndoNow(session)) return session;
  return { ...session, history: undo(session.history), undosUsed: session.undosUsed + 1 };
};

export const endRun = (session: Session): Session =>
  isFinished(session) ? session : { ...session, ended: true };

export const snapshotOf = (session: Session): Snapshot => ({
  options: session.options,
  seed: session.seed,
  moves: encodeMoves(session.history.moves),
  undosUsed: session.undosUsed,
  date: session.date,
  ended: session.ended,
});

/** Rebuilds a session by replaying its moves; null when the snapshot does not replay cleanly. */
export const restoreSession = (snapshot: Snapshot): Session | null => {
  let session: Session;
  try {
    session = startSession(snapshot.options, snapshot.seed, snapshot.date);
  } catch {
    return null;
  }
  const decoded = decodeMoves(snapshot.moves);
  if (!decoded.ok) return null;
  for (const move of decoded.moves) {
    const step = play(session, move);
    if (!step) return null;
    session = step.session;
  }
  return { ...session, undosUsed: snapshot.undosUsed, ended: snapshot.ended };
};
