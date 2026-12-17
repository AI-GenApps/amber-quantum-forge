import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { WheelieState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): WheelieState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const hold = (
  state: WheelieState,
  seat: Seat,
  throttle: boolean,
  brake = false,
): WheelieState =>
  core.apply(state, seat, { type: "hold", throttle, brake }, { rng: createRng(0) });

/** Steps the round `steps` times with one rng, so gusts follow the seed. */
export const wait = (state: WheelieState, steps: number, seed = 1): WheelieState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};
