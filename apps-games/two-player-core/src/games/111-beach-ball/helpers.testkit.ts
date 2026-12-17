import type { Seat } from "../../match/seats";
import { type BallAction, type BallState, core } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BallState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const send = (state: BallState, seat: Seat, action: BallAction): BallState =>
  core.apply(state, seat, action, context);

/** The stick in the seat's own frame: x right, y toward the middle of the pool. */
export const stick = (state: BallState, seat: Seat, x: number, y: number): BallState =>
  send(state, seat, { type: "steer", x, y });

export const wait = (state: BallState, steps: number): BallState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Puts the ball in the world frame, with a velocity. */
export const withBall = (state: BallState, x: number, y: number, vx = 0, vy = 0): BallState => ({
  ...state,
  ball: { x, y, vx, vy },
});

/** Puts a swimmer at rest at a world position. */
export const place = (state: BallState, seat: Seat, x: number, y: number): BallState => ({
  ...state,
  swimmers: { ...state.swimmers, [seat]: { ...state.swimmers[seat], x, y, vx: 0, vy: 0 } },
});
