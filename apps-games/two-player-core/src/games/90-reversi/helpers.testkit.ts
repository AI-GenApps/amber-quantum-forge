import type { Seat } from "../../match/seats";
import { core, type ReversiAction, type ReversiState } from "./index";
import { type Cell, countDiscs, legalCells } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): ReversiState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const step = (state: ReversiState, cell: number): ReversiState =>
  core.apply(state, state.turn, { cell }, { rng: createRng(0) });

/** Plays random legal squares for `plies` placements (or until the round ends). */
export const randomPosition = (seed: number, plies: number): ReversiState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action: ReversiAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};

/** Plays random legal squares until the round is decided. */
export const finishedGame = (seed: number): ReversiState => randomPosition(seed, 200);

/** A state from 8 rows of text: `x` is seat 1, `o` is seat 2, `.` is empty. */
export const fromRows = (rows: readonly string[], turn: Seat): ReversiState => {
  const cells: Cell[] = rows
    .join("")
    .split("")
    .map((c) => (c === "x" ? "p1" : c === "o" ? "p2" : null));
  const base = fresh(turn);
  return {
    ...base,
    board: { ...base.board, cells },
    turn,
    legal: legalCells(cells, turn),
    counts: countDiscs(cells),
  };
};
