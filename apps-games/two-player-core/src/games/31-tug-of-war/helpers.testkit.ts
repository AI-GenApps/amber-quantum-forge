import type { Seat } from "../../match/seats";
import { core, type TugState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): TugState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const tap = (state: TugState, seat: Seat): TugState =>
  core.apply(state, seat, { type: "tap" }, context);

export const wait = (state: TugState, steps: number): TugState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** `seat` taps once every `gap` steps until it has tapped `count` times, or the pull is decided. */
export const mash = (state: TugState, seat: Seat, count: number, gap = 2): TugState => {
  let next = state;
  for (let i = 0; i < count && core.outcome(next) === null; i += 1) {
    next = tap(next, seat);
    next = wait(next, gap);
  }
  return next;
};
