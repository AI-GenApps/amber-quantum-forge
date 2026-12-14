import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { KnifeState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): KnifeState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const toss = (state: KnifeState, seat: Seat): KnifeState =>
  core.apply(state, seat, { type: "throw" }, context);

export const wait = (state: KnifeState, steps: number): KnifeState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A copy of the state with a still log: no obstacles, no flip soon, so tests control the angle. */
export const calm = (state: KnifeState, angle = 0): KnifeState => ({
  ...state,
  angle,
  blades: [],
  flipAt: 1_000_000,
});
