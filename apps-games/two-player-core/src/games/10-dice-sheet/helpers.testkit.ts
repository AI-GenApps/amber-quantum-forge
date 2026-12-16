import type { Rng } from "@web-games/kit";
import { createSheet, fillRow, type Scoresheet } from "../../kits/card";
import type { Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import type { SheetConfig } from "./sheet";
import type { DiceAction, DiceState, DiceView } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export type DiceCore = GameCore<DiceState, DiceAction, DiceView>;

export const fresh = (core: DiceCore, firstSeat: Seat = "p1", seed = 1): DiceState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const act = (
  core: DiceCore,
  state: DiceState,
  seat: Seat,
  action: DiceAction,
  rng: Rng = makeRng(1),
): DiceState => core.apply(state, seat, action, { rng });

/** The state with the dice forced to `values` (rolled, nothing held, `rollsLeft` left). */
export const withDice = (state: DiceState, values: number[], rollsLeft = 2): DiceState => ({
  ...state,
  hand: { ...state.hand, values, held: values.map(() => false), rollsLeft },
});

/** `seat` writes `dice` into `row` this turn. */
export const write = (core: DiceCore, state: DiceState, row: number, dice: number[]): DiceState => {
  const seat = state.turn as Seat;
  return act(core, withDice(state, dice), seat, { type: "score", row });
};

/** Plays a whole round with a random legal policy and returns the final state. */
export const playRandom = (core: DiceCore, seed: number, firstSeat: Seat = "p1"): DiceState => {
  const rng = makeRng(seed);
  let state = fresh(core, firstSeat, seed);
  while (state.turn !== null) {
    const seat = state.turn;
    const actions = core.legalActions?.(state, seat) ?? [];
    state = core.apply(state, seat, rng.pick(actions), { rng });
  }
  return state;
};

/** A full sheet whose rows hold `values` in order. */
export const filledSheet = (config: SheetConfig, values: readonly number[]): Scoresheet<string> =>
  config.rows.reduce(
    (sheet, row, i) => fillRow(sheet, row.key, values[i] ?? 0),
    createSheet(config.rows.map((row) => row.key)),
  );

/** A finished-round state with the two sheets given as row values. */
export const finished = (
  core: DiceCore,
  config: SheetConfig,
  p1: readonly number[],
  p2: readonly number[],
): DiceState => ({
  ...fresh(core),
  turn: null,
  sheets: { p1: filledSheet(config, p1), p2: filledSheet(config, p2) },
});
