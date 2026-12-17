import type { Seat } from "../../match/seats";
import { core } from "./index";
import { ringX } from "./ring";
import { spotOf } from "./rules";
import type { Ball, Court, HoopState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): HoopState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const flap = (state: HoopState, seat: Seat): HoopState =>
  core.apply(state, seat, { type: "flap" }, context);

export const wait = (state: HoopState, steps: number): HoopState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const withCourt = (state: HoopState, seat: Seat, patch: Partial<Court>): HoopState => ({
  ...state,
  courts: { ...state.courts, [seat]: { ...state.courts[seat], ...patch } },
});

export const withBall = (state: HoopState, seat: Seat, ball: Partial<Ball>): HoopState =>
  withCourt(state, seat, { ball: { ...state.courts[seat].ball, ...ball } });

/** Where the ring of `seat` is right now. */
export const ringOf = (state: HoopState, seat: Seat): { x: number; y: number } => {
  const court = state.courts[seat];
  const spot = spotOf(state, court);
  return { x: ringX(spot.x, court.age, court.baskets), y: spot.y };
};

/** Puts the ball of `seat` a hair above the ring plane, `dx` off the ring centre, falling. */
export const aimAtRing = (state: HoopState, seat: Seat, dx = 0): HoopState => {
  const ring = ringOf(state, seat);
  return withBall(state, seat, { x: ring.x + dx, y: ring.y - 1, vx: 0, vy: 200 });
};

/** Scores one basket for `seat`: aim, step, and let the 0.4 s respawn pass. */
export const score = (state: HoopState, seat: Seat): HoopState => {
  const before = state.courts[seat].baskets;
  let next = wait(aimAtRing(state, seat), 1);
  if (next.courts[seat].baskets !== before + 1) throw new Error("test setup: no basket scored");
  next = withBall(next, seat, { y: 100, vy: 0, vx: 0 });
  return next;
};

/** Both balls resting on the floor, below every ring, so nothing scores by accident. */
export const parked = (state: HoopState): HoopState =>
  withBall(withBall(state, "p1", { y: 386, vy: 0 }), "p2", { y: 386, vy: 0 });
