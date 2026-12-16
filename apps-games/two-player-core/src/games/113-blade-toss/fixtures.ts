import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { BladeAction, BladeState } from "./types";

/**
 * Test fixtures, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BladeState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const send = (state: BladeState, seat: Seat, action: BladeAction): BladeState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

export const wait = (state: BladeState, steps: number): BladeState => {
  const ctx = { rng: makeRng(0) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** A swipe up the screen (toward the rival) at a speed that throws. */
export const SWIPE_UP = { type: "throw", dx: 0, dy: -1, speed: 1000 } as const;
