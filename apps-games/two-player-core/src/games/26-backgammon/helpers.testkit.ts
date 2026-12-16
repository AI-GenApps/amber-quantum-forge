import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { StepContext } from "../../match/types";
import { core as backgammonCore } from "./index";
import { type BackgammonAction, type BackgammonState, type Board, POINTS } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);
export const ctx = (seed = 1): StepContext => ({ rng: makeRng(seed) });

export const fresh = (firstSeat: Seat = "p1", seed = 1): BackgammonState =>
  backgammonCore.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

/** A board from sparse point maps: Red counts and Blue counts keyed by point index. */
export const makeBoard = (
  red: Readonly<Record<number, number>>,
  blue: Readonly<Record<number, number>>,
  extra: { bar?: { p1?: number; p2?: number }; off?: { p1?: number; p2?: number } } = {},
): Board => {
  const points = Array.from({ length: POINTS }, () => 0);
  for (const [i, n] of Object.entries(red)) points[Number(i)] = n;
  for (const [i, n] of Object.entries(blue)) points[Number(i)] = -n;
  return {
    points,
    bar: { p1: extra.bar?.p1 ?? 0, p2: extra.bar?.p2 ?? 0 },
    off: { p1: extra.off?.p1 ?? 0, p2: extra.off?.p2 ?? 0 },
  };
};

/** A state in the move phase for `turn` with the given dice still to play. */
export const inMove = (
  board: Board,
  turn: Seat,
  remaining: readonly number[],
  moves = 0,
): BackgammonState => ({
  ...board,
  turn,
  phase: "move",
  remaining,
  roll: {
    seat: turn,
    dice: [remaining[0] ?? 1, remaining[1] ?? remaining[0] ?? 1],
    blocked: false,
  },
  moves,
  winner: null,
  capped: false,
});

export const inRoll = (board: Board, turn: Seat, moves = 0): BackgammonState => ({
  ...inMove(board, turn, [], moves),
  phase: "roll",
  roll: null,
});

export const play = (
  state: BackgammonState,
  seat: Seat,
  action: BackgammonAction,
  seed = 1,
): BackgammonState => backgammonCore.apply(state, seat, action, ctx(seed));

/** A rng whose dice come out as the given values (rollDie draws `range(1, 6)` per die). */
export const loadedRng = (...dice: number[]): Rng => {
  const base = makeRng(1);
  let index = 0;
  return {
    ...base,
    range: (min: number, max: number) => {
      const value = dice[index % dice.length] ?? min;
      index += 1;
      return Math.min(max, Math.max(min, value));
    },
  };
};

export const rollWith = (state: BackgammonState, ...dice: number[]): BackgammonState =>
  backgammonCore.apply(state, state.turn, { type: "roll" }, { rng: loadedRng(...dice) });
