import type { Seat } from "../../match/seats";
import { core, type RoadState, type Row, type SteerAction } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): RoadState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

/** A round on a hand-made road. */
export const withRows = (rows: readonly Row[], seed = 1): RoadState => ({
  ...fresh(seed),
  rows,
  cursor: 0,
});

const context = { rng: createRng(0) };

export const steer = (state: RoadState, seat: Seat, dir: -1 | 1): RoadState =>
  core.apply(state, seat, { type: "steer", dir }, context);

export const send = (state: RoadState, seat: Seat, action: SteerAction): RoadState =>
  core.apply(state, seat, action, context);

export const wait = (state: RoadState, steps: number): RoadState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};
