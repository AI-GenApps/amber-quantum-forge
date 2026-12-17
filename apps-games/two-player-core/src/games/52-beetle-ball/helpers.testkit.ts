import type { Seat } from "../../match/seats";
import { type Beetle, type BeetleAction, type BeetleState, core, type Mover } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BeetleState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const send = (state: BeetleState, seat: Seat, action: BeetleAction): BeetleState =>
  core.apply(state, seat, action, { rng: createRng(0) });

/** The stick in the seat's own frame: x right, y toward the middle of the arena. */
export const stick = (state: BeetleState, seat: Seat, x: number, y: number): BeetleState =>
  send(state, seat, { type: "steer", x, y });

export const wait = (state: BeetleState, steps: number, seed = 0): BeetleState => {
  const ctx = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** Puts the ball at a spot with a velocity. */
export const withBall = (state: BeetleState, ball: Partial<Mover>): BeetleState => ({
  ...state,
  ball: { ...state.ball, ...ball },
});

/** Puts a beetle at a spot (at rest unless said otherwise). */
export const withBeetle = (
  state: BeetleState,
  seat: Seat,
  beetle: Partial<Beetle>,
): BeetleState => ({
  ...state,
  beetles: { ...state.beetles, [seat]: { ...state.beetles[seat], ...beetle } },
});
