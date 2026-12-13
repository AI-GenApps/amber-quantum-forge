import { UNDO_LIMIT } from "./elements";
import { applyMove, type ForgeEvent, type Move, newGame, type State } from "./game";

/**
 * Client-side play session with a few undos. Undo is not part of a replay: `moves` only holds the
 * moves that still stand, which is what gets encoded and submitted.
 */
export interface Run {
  readonly seed: number;
  readonly state: State;
  /** Moves that stand, in order: exactly what `replay(seed, moves)` reproduces. */
  readonly moves: readonly Move[];
  /** Earlier states (newest last), at most `UNDO_LIMIT` of them. */
  readonly past: readonly State[];
  readonly undosLeft: number;
}

export const startRun = (seed: number, undos: number = UNDO_LIMIT): Run => ({
  seed,
  state: newGame(seed),
  moves: [],
  past: [],
  undosLeft: undos,
});

/** Plays a move; throws `IllegalMoveError` like `applyMove`. */
export const playMove = (run: Run, move: Move): { run: Run; events: readonly ForgeEvent[] } => {
  const step = applyMove(run.state, move);
  const past = [...run.past, run.state].slice(-UNDO_LIMIT);
  return {
    run: { ...run, state: step.state, moves: [...run.moves, move], past },
    events: step.events,
  };
};

export const canUndo = (run: Run): boolean => run.undosLeft > 0 && run.past.length > 0;

/** Steps back one move, or null when no undo is left or nothing was played. */
export const undoMove = (run: Run): Run | null => {
  const previous = run.past[run.past.length - 1];
  if (!canUndo(run) || !previous) return null;
  return {
    ...run,
    state: previous,
    moves: run.moves.slice(0, -1),
    past: run.past.slice(0, -1),
    undosLeft: run.undosLeft - 1,
  };
};
