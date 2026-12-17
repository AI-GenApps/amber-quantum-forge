import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { TrackAction, TrackState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): TrackState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const throttle = (state: TrackState, seat: Seat, on: boolean): TrackState =>
  core.apply(state, seat, { type: "throttle", on } satisfies TrackAction, context);

export const wait = (state: TrackState, steps: number): TrackState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Edits one car of a state, for setting up a position. */
export const withCar = (
  state: TrackState,
  seat: Seat,
  car: Partial<TrackState["cars"][Seat]>,
): TrackState => ({ ...state, cars: { ...state.cars, [seat]: { ...state.cars[seat], ...car } } });
