import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Ball, Crab, VolleyAction, VolleyState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): VolleyState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const act = (state: VolleyState, seat: Seat, action: VolleyAction): VolleyState =>
  core.apply(state, seat, action, context);

/** Steps the round `steps` times, or until it is over. */
export const wait = (state: VolleyState, steps: number): VolleyState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

export const withBall = (state: VolleyState, ball: Partial<Ball>): VolleyState => ({
  ...state,
  phase: "rally",
  pauseLeft: 0,
  ball: { ...state.ball, ...ball },
});

export const withCrab = (state: VolleyState, seat: Seat, crab: Partial<Crab>): VolleyState => ({
  ...state,
  crabs: { ...state.crabs, [seat]: { ...state.crabs[seat], ...crab } },
});

/** A rally in progress: the pause is over and the ball is where `ball` says. */
export const rally = (ball: Partial<Ball>, seed = 1): VolleyState => withBall(fresh(seed), ball);

/** A crab standing at (x, y) in the world frame. */
export const standAt = (state: VolleyState, seat: Seat, x: number, y: number): VolleyState =>
  withCrab(state, seat, { x, y, tx: x, ty: y, speed: 0 });
