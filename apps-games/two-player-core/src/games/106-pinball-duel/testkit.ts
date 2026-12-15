import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { pinballDuelCore as core } from "./index";
import type { Ball, PinballAction, PinballState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): PinballState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: makeRng(1) };

export const wait = (state: PinballState, steps: number): PinballState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: PinballState, seat: Seat, action: PinballAction): PinballState =>
  core.apply(state, seat, action, context);

export const flipOf = (seat: Seat, side: "left" | "right", down: boolean): PinballAction => ({
  type: "flip",
  seat,
  side,
  down,
});

/** A ball in play: the serve pause is over and the ball is placed by hand. */
export const playing = (ball: Partial<Ball>, seed = 1): PinballState => ({
  ...fresh(seed),
  pause: 0,
  ball: { x: 50, y: 100, vx: 0, vy: 0, ...ball },
});
