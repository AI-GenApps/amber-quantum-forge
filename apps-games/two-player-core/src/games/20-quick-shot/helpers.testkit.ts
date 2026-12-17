import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { QuickState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): QuickState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const lock = (state: QuickState, seat: Seat): QuickState =>
  core.apply(state, seat, { type: "lock" }, context);

export const wait = (state: QuickState, steps: number): QuickState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};
