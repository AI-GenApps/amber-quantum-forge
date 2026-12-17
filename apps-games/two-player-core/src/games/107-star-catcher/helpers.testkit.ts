import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Comet, Mover, StarAction, StarState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): StarState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const wait = (state: StarState, steps: number, seed = 9): StarState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const send = (state: StarState, seat: Seat, action: StarAction): StarState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

/** An empty field: the holes parked in the middle, no star due for a long time. */
export const quiet = (patch: Partial<StarState> = {}): StarState => ({
  ...fresh(),
  holes: [
    { x: 20, y: 80, vx: 0, vy: 0 },
    { x: 80, y: 80, vx: 0, vy: 0 },
  ],
  nextStarAt: 1_000_000,
  ...patch,
});

export const comet = (patch: Partial<Comet> = {}): Comet => ({
  x: 50,
  y: 130,
  vx: 0,
  vy: 0,
  stick: { x: 0, y: 0 },
  stun: 0,
  immune: 0,
  ...patch,
});

export const hole = (x: number, y: number, vx = 0, vy = 0): Mover => ({ x, y, vx, vy });
