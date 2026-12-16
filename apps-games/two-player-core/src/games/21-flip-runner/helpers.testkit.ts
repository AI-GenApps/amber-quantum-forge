import type { Seat } from "../../match/seats";
import { core, type FlipState, type Runner, type Zone } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): FlipState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const wait = (state: FlipState, steps: number): FlipState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const flip = (state: FlipState, seat: Seat): FlipState =>
  core.apply(state, seat, { type: "flip" }, context);

export const zone = (patch: Partial<Zone> & Pick<Zone, "wall" | "start" | "end">): Zone => ({
  id: 0,
  kind: "gap",
  ...patch,
});

/** A state with the given zones and no random ones. */
export const withZones = (zones: readonly Zone[], state: FlipState = fresh()): FlipState => ({
  ...state,
  zones,
});

export const withRunner = (state: FlipState, seat: Seat, patch: Partial<Runner>): FlipState => ({
  ...state,
  runners: { ...state.runners, [seat]: { ...state.runners[seat], ...patch } },
});
