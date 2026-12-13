import type { Move, State } from "./types";

/** Past states kept for undo; older ones are dropped. */
export const UNDO_DEPTH = 30;

/**
 * Client-side undo. The server never sees it: only the moves still on the stack are submitted
 * or replayed, so an undone move is simply a move that was never played.
 */
export interface History {
  readonly present: State;
  readonly past: readonly State[];
  readonly moves: readonly Move[];
}

export const startHistory = (state: State): History => ({ present: state, past: [], moves: [] });

/** Undo exists in campaign levels and endless play, never on the daily board (it would be cheating). */
export const canUndoIn = (state: State): boolean => state.mode !== "daily";

export const canUndo = (history: History): boolean =>
  canUndoIn(history.present) && history.past.length > 0;

/** Records a move that produced `next` from the present state. */
export const pushHistory = (history: History, move: Move, next: State): History => ({
  present: next,
  past: [...history.past, history.present].slice(-UNDO_DEPTH),
  moves: [...history.moves, move],
});

/** Back one move; the same history when there is nothing to undo or undo is not allowed. */
export const undo = (history: History): History => {
  if (!canUndo(history)) return history;
  const past = history.past.slice(0, -1);
  return {
    present: history.past[history.past.length - 1] as State,
    past,
    moves: history.moves.slice(0, -1),
  };
};
