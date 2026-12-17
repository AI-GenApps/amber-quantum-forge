import type { Seat } from "../../match/seats";
import { core, type FlowState, type Mover, type PushAction } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): FlowState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const send = (state: FlowState, seat: Seat, action: PushAction): FlowState =>
  core.apply(state, seat, action, context);

export const push = (state: FlowState, seat: Seat, side: "left" | "right"): FlowState =>
  send(state, seat, { type: "push", side });

export const wait = (state: FlowState, steps: number): FlowState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Puts a seat's ball somewhere with a velocity. */
export const withBall = (state: FlowState, seat: Seat, ball: Mover | null): FlowState => ({
  ...state,
  tanks: { ...state.tanks, [seat]: { ...state.tanks[seat], ball } },
});

/** Stills the water, so a flight depends only on the pushes. */
export const calm = (state: FlowState): FlowState => ({ ...state, flips: [], sign: 1 });
