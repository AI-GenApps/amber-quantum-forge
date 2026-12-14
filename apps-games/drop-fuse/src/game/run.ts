import {
  applyMove,
  type DropFuseEvent,
  decodeMoves,
  type Move,
  newGame,
  replay,
  type State,
} from "@web-games/drop-fuse-core";
import { freshSession, type Session } from "../state/profile";

export type Mode = "classic" | "daily";

/** One game: its seed, the columns played and the state they produce. Pure and immutable. */
export interface Run {
  readonly mode: Mode;
  readonly seed: number;
  /** UTC date of a daily board, null in classic. */
  readonly date: string | null;
  readonly moves: readonly Move[];
  readonly state: State;
  readonly firstChain: number;
  readonly session: Session;
}

export const startRun = (mode: Mode, seed: number, date: string | null = null): Run => ({
  mode,
  seed,
  date,
  moves: [],
  state: newGame(seed),
  firstChain: 0,
  session: freshSession(),
});

const rebuildBoard = (seed: number, moves: readonly Move[]) => {
  let state = newGame(seed);
  let firstChain = 0;
  for (const move of moves) {
    state = applyMove(state, move).state;
    if (firstChain === 0 && state.lastChain >= 2) firstChain = state.lastChain;
  }
  return { state, firstChain };
};

/** Rebuilds a run from its saved seed and moves; null when they do not replay (tampered data). */
export const restoreRun = (
  mode: Mode,
  seed: number,
  date: string | null,
  encoded: string,
  session: Session,
): Run | null => {
  const decoded = decodeMoves(encoded);
  if (!decoded.ok || !replay(seed, decoded.moves).valid) return null;
  return { mode, seed, date, moves: decoded.moves, ...rebuildBoard(seed, decoded.moves), session };
};

export interface DropResult {
  readonly run: Run;
  readonly before: State;
  readonly events: readonly DropFuseEvent[];
}

/** Drops the next tile into `column`. Throws `IllegalMoveError` after the game is over. */
export const dropInto = (run: Run, column: number): DropResult => {
  const step = applyMove(run.state, column);
  return {
    run: {
      ...run,
      moves: [...run.moves, column],
      state: step.state,
      firstChain: run.firstChain || (step.state.lastChain >= 2 ? step.state.lastChain : 0),
    },
    before: run.state,
    events: step.events,
  };
};

export const canUndo = (run: Run): boolean =>
  run.moves.length > 0 &&
  !run.state.over &&
  run.session.undosLeft > 0 &&
  run.session.undoneAt !== run.moves.length;

/** Takes the last drop back (one step; never a chain). The caller checks `canUndo` first. */
export const undoRun = (run: Run): Run => {
  const moves = run.moves.slice(0, -1);
  return {
    ...run,
    moves,
    ...rebuildBoard(run.seed, moves),
    session: { undosLeft: run.session.undosLeft - 1, undoneAt: moves.length },
  };
};
