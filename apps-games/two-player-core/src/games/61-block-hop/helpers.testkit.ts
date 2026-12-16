import type { Seat } from "../../match/seats";
import { core, type DropAction, type HopState, type Pad } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): HopState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const drop = (state: HopState, seat: Seat): HopState =>
  core.apply(state, seat, { type: "drop" }, context);

export const send = (state: HopState, seat: Seat, action: DropAction): HopState =>
  core.apply(state, seat, action, context);

export const wait = (state: HopState, steps: number): HopState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Changes one pad, for setting up a drop at a chosen offset. */
export const withPad = (state: HopState, seat: Seat, patch: Partial<Pad>): HopState => ({
  ...state,
  pads: { ...state.pads, [seat]: { ...state.pads[seat], ...patch } },
});
