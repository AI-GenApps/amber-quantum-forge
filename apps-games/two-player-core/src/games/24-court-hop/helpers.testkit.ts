import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Ball, CourtState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): CourtState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const wait = (state: CourtState, steps: number): CourtState => {
  const rng = makeRng(1);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const jump = (state: CourtState, seat: Seat): CourtState =>
  core.apply(state, seat, { type: "jump" }, { rng: makeRng(1) });

/** A rally in progress with the ball placed by hand. */
export const rally = (ball: Ball, patch: Partial<CourtState> = {}): CourtState => ({
  ...fresh(),
  phase: "rally",
  wait: 0,
  lastHitter: "p1",
  ball,
  ...patch,
});
