import type { Seat } from "../../match/seats";
import { core, type SuperAction, type SuperState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): SuperState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const move = (state: SuperState, board: number, cell: number): SuperState =>
  core.apply(state, state.turn, { board, cell }, { rng: createRng(0) });

/** Plays `[board, cell]` pairs in order from `from`, checking each is legal for the seat to move. */
export const play = (moves: readonly (readonly [number, number])[], from = fresh()): SuperState =>
  moves.reduce((state, [board, cell]) => {
    if (!core.isLegal(state, state.turn, { board, cell })) {
      throw new Error(`test setup: ${board}:${cell} is not legal for ${state.turn}`);
    }
    return move(state, board, cell);
  }, from);

/** A position with the given marks (board, cell, seat), owners recomputed by the rules of play being skipped. */
export const withMarks = (
  marks: readonly (readonly [number, number, Seat])[],
  rest: Partial<SuperState> = {},
): SuperState => {
  const cells = fresh().cells.slice();
  for (const [board, cell, seat] of marks) cells[board * 9 + cell] = seat;
  return { ...fresh(), cells, moves: marks.length, ...rest };
};

export const randomGame = (seed: number): SuperState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  while (core.outcome(state) === null) {
    const action: SuperAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = move(state, action.board, action.cell);
  }
  return state;
};
