import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { swipeToLand } from "./board";
import { AIM_TICKS, TALLY_TICKS } from "./constants";
import { core } from "./index";
import type { Bag, BagAction, BagState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BagState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

const ctx = (seed = 9) => ({ rng: makeRng(seed) });

export const play = (state: BagState, seat: Seat, action: BagAction): BagState =>
  core.apply(state, seat, action, ctx());

export const wait = (state: BagState, steps: number): BagState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx()) ?? next;
  return next;
};

/** Steps until the throw is settled and the next aim (or the tally) begins. */
export const settleThrow = (state: BagState): BagState => {
  let next = state;
  while (next.phase === "slide") next = wait(next, 1);
  return next;
};

/** Steps through the tally beat. */
export const finishTally = (state: BagState): BagState => wait(state, TALLY_TICKS);

export const letTimerRun = (state: BagState): BagState => wait(state, AIM_TICKS);

/** The throwing seat throws at (x, y) in the world frame and the bag settles. */
export const throwAt = (state: BagState, x: number, y: number): BagState => {
  const seat = state.turn;
  return settleThrow(play(state, seat, swipeToLand(seat, { x, y })));
};

/** Plays a whole round with every bag in the hole, miss, or at the given world spots in order. */
export const playRound = (
  state: BagState,
  spots: readonly (readonly [number, number])[],
): BagState => spots.reduce((next, [x, y]) => throwAt(next, x, y), state);

export const bagAt = (
  id: number,
  seat: Seat,
  x: number,
  y: number,
  extra: Partial<Bag> = {},
): Bag => ({
  id,
  seat,
  x,
  y,
  vx: 0,
  vy: 0,
  hole: false,
  ...extra,
});

export const withBags = (state: BagState, bags: readonly Bag[]): BagState => ({
  ...state,
  bags,
  nextId: bags.reduce((top, bag) => Math.max(top, bag.id), 0) + 1,
});

/** A throw that flies past the far end: it never lands on the board. */
export const missBoard = (state: BagState): BagState =>
  throwAt(state, 0, state.turn === "p1" ? -40 : 40);
