import type { Seat } from "../../match/seats";
import { type CrownAction, type CrownState, core, type Obstacle } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): CrownState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const send = (state: CrownState, seat: Seat, action: CrownAction): CrownState =>
  core.apply(state, seat, action, context);

/** The stick in the seat's own frame: x right, y toward the middle of the yard. */
export const stick = (state: CrownState, seat: Seat, x: number, y: number): CrownState =>
  send(state, seat, { type: "steer", x, y });

export const wait = (state: CrownState, steps: number): CrownState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** An empty yard, for tests of movement and the crown alone. */
export const bare = (
  state: CrownState = fresh(),
  obstacles: readonly Obstacle[] = [],
): CrownState => ({
  ...state,
  obstacles,
});

/** Puts a runner at rest at a world position. */
export const place = (state: CrownState, seat: Seat, x: number, y: number): CrownState => ({
  ...state,
  runners: { ...state.runners, [seat]: { x, y, vx: 0, vy: 0 } },
});

export const holding = (state: CrownState, seat: Seat | null): CrownState => ({
  ...state,
  holder: seat,
});
