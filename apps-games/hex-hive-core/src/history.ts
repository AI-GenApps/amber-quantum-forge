import { applyMove, type HexEvent, type Move, type State } from "./game";

/** Undos per game. Undo is a client convenience: it is not part of the replayed move list. */
export const UNDO_LIMIT = 3;

/**
 * A game in progress with undo. States are immutable, so undo just returns to an earlier state,
 * including its generator: the same swipe afterwards spawns the same tile (no spawn fishing).
 * `moves` is exactly the list the server replays: undone moves are not in it.
 */
export interface History {
  readonly present: State;
  readonly past: readonly State[];
  /** The moves that led to `present`. */
  readonly moves: readonly Move[];
  readonly undosLeft: number;
}

export const startHistory = (state: State, undosLeft = UNDO_LIMIT): History => ({
  present: state,
  past: [],
  moves: [],
  undosLeft,
});

/** Plays a move; throws `IllegalMoveError` like `applyMove`. */
export const play = (history: History, move: Move): { history: History; events: HexEvent[] } => {
  const step = applyMove(history.present, move);
  return {
    history: {
      present: step.state,
      past: [...history.past, history.present],
      moves: [...history.moves, move],
      undosLeft: history.undosLeft,
    },
    events: [...step.events],
  };
};

export const canUndo = (history: History): boolean =>
  history.past.length > 0 && history.undosLeft > 0;

/** Takes back the last move; the same history when there is nothing to undo or no undo left. */
export const undo = (history: History): History => {
  const previous = history.past[history.past.length - 1];
  if (previous === undefined || history.undosLeft <= 0) return history;
  return {
    present: previous,
    past: history.past.slice(0, -1),
    moves: history.moves.slice(0, -1),
    undosLeft: history.undosLeft - 1,
  };
};
