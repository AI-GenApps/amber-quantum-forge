import type { Seat } from "../../match/seats";
import { type CheckersAction, type CheckersState, core } from "./index";
import type { Piece } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): CheckersState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** Plays the hops in order, each by the seat whose turn it is. */
export const play = (
  hops: readonly CheckersAction[],
  from: CheckersState = fresh(),
): CheckersState =>
  hops.reduce((state, hop) => core.apply(state, state.turn, hop, { rng: createRng(0) }), from);

const PIECES: Readonly<Record<string, Piece>> = { ".": 0, r: 1, R: 2, b: 3, B: 4 };

/**
 * A position from eight rows of eight characters (as seat 1 sees the board, light squares always `_` or
 * `.`): `r` red man (seat 1), `R` red king, `b` blue man (seat 2), `B` blue king, `.` empty.
 * Only the dark squares (row + column odd) are read.
 */
export const position = (
  rows: readonly string[],
  turn: Seat = "p1",
  extra: Partial<CheckersState> = {},
): CheckersState => {
  const squares: Piece[] = [];
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if ((r + c) % 2 === 1) squares.push(PIECES[ch] ?? 0);
    });
  });
  if (squares.length !== 32) throw new Error("position: eight rows of eight expected");
  return { ...fresh(turn), squares, ...extra };
};

export const randomPosition = (seed: number, plies: number): CheckersState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action: CheckersAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};
