import type { Seat } from "../../match/seats";
import { core, type Fish, type FishState, type Row, type SteerAction } from "./index";
import { freeSpans } from "./rows";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): FishState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const send = (state: FishState, seat: Seat, action: SteerAction): FishState =>
  core.apply(state, seat, action, context);

export const steerTo = (state: FishState, seat: Seat, x: number): FishState =>
  send(state, seat, { type: "steer", x });

export const wait = (state: FishState, steps: number): FishState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A coral row at lane distance `y` with the given blocks. */
export const rowAt = (id: number, y: number, blocks: readonly [number, number][]): Row => ({
  id,
  y,
  blocks: blocks.map(([x0, x1]) => ({ x0, x1 })),
  free: freeSpans(blocks.map(([x0, x1]) => ({ x0, x1 }))),
});

/** A round on a hand-made set of rows. */
export const withRows = (rows: readonly Row[], seed = 1): FishState => ({ ...fresh(seed), rows });

/** Changes one fish. */
export const withFish = (state: FishState, seat: Seat, patch: Partial<Fish>): FishState => ({
  ...state,
  fish: { ...state.fish, [seat]: { ...state.fish[seat], ...patch } },
});
