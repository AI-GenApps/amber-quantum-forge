import type { Seat } from "../../match/seats";
import { bambooSliceCore as core } from "./index";
import { fullRow } from "./rules";
import type { BambooAction, BambooState, CaneRow } from "./types";

/**
 * Test fixtures, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number) => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): BambooState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

/** Steps the core `count` times. */
export const run = (state: BambooState, count: number): BambooState => {
  let current = state;
  for (let i = 0; i < count; i += 1) current = core.step?.(current, { rng: makeRng(1) }) ?? current;
  return current;
};

/** A straight swipe: heading 0, no bend. */
export const straight: BambooAction = { type: "swipe", dx: 0, dy: -80, curve: 0, speed: 600 };

export const swipe = (state: BambooState, seat: Seat, action: BambooAction): BambooState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

/** Builds a row in the owner's frame from the indices still standing. */
export const rowOf = (...standing: number[]): CaneRow =>
  fullRow().map((_, i) => standing.includes(i));

export const withCanes = (state: BambooState, p1: CaneRow, p2: CaneRow): BambooState => ({
  ...state,
  canes: { p1, p2 },
});

/** Throws one swipe for the seat to move and plays the flight and return beat out. */
export const throwAndSettle = (state: BambooState, action: BambooAction): BambooState => {
  const thrown = swipe(state, state.turn, action);
  return run(thrown, 54 + 36);
};
