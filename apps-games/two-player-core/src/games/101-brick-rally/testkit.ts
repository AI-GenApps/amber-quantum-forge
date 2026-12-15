import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { brickRallyCore as core } from "./index";
import type { Ball, RallyAction, RallyState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): RallyState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const wait = (state: RallyState, steps: number, seed = 1): RallyState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const send = (state: RallyState, seat: Seat, action: RallyAction): RallyState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

/** A ball placed by hand, in play. */
export const ball = (x: number, y: number, vx: number, vy: number): Ball => ({
  x,
  y,
  vx,
  vy,
  out: 0,
  toward: "p1",
  ramp: 1000,
});

/** A state with both balls placed by hand (the second one parked far away unless given). */
export const withBalls = (state: RallyState, first: Ball, second?: Ball): RallyState => ({
  ...state,
  balls: [first, second ?? { ...ball(50, 30, 0, 0), out: 100000 }],
});
