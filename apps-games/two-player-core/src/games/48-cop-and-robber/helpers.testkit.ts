import type { Seat } from "../../match/seats";
import { type ChaseAction, type ChaseState, core } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): ChaseState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const send = (state: ChaseState, seat: Seat, action: ChaseAction): ChaseState =>
  core.apply(state, seat, action, context);

/** The stick in the seat's own frame: x right, y toward the middle of the room. */
export const stick = (state: ChaseState, seat: Seat, x: number, y: number): ChaseState =>
  send(state, seat, { type: "steer", x, y });

export const wait = (state: ChaseState, steps: number): ChaseState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Puts the robber and the cop at rest at world positions. */
export const place = (
  state: ChaseState,
  robber: { x: number; y: number },
  cop: { x: number; y: number },
): ChaseState => ({
  ...state,
  robber: { ...robber, vx: 0, vy: 0 },
  cop: { ...cop, vx: 0, vy: 0 },
});
