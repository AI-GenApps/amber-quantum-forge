import type { Seat } from "../../match/seats";
import { core, type SpinnerAction, type SpinnerState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): SpinnerState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const send = (state: SpinnerState, seat: Seat, action: SpinnerAction): SpinnerState =>
  core.apply(state, seat, action, context);

export const steer = (state: SpinnerState, seat: Seat, x: number, y: number): SpinnerState =>
  send(state, seat, { type: "steer", seat, x, y });

export const wait = (state: SpinnerState, steps: number): SpinnerState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A state with the spinners put where a test wants them (world frame). */
export const place = (
  state: SpinnerState,
  p1: Partial<SpinnerState["spinners"]["p1"]>,
  p2: Partial<SpinnerState["spinners"]["p2"]> = {},
): SpinnerState => ({
  ...state,
  spinners: {
    p1: { ...state.spinners.p1, ...p1 },
    p2: { ...state.spinners.p2, ...p2 },
  },
});

/** Steps until the round is decided (at most `limit` steps) and stops on the deciding step. */
export const settle = (state: SpinnerState, limit = 3000): SpinnerState => {
  let next = state;
  for (let i = 0; i < limit && next.winner === null; i += 1) next = wait(next, 1);
  return next;
};
