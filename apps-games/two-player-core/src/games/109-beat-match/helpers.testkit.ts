import type { Seat } from "../../match/seats";
import { type BeatState, core, type Lane, type TapAction } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): BeatState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const wait = (state: BeatState, steps: number): BeatState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Steps until the clock reads `tick`. */
export const waitTo = (state: BeatState, tick: number): BeatState => wait(state, tick - state.tick);

export const send = (state: BeatState, seat: Seat, action: TapAction): BeatState =>
  core.apply(state, seat, action, context);

export const tap = (state: BeatState, seat: Seat, lane: Lane): BeatState =>
  send(state, seat, { type: "tap", lane });

/** A state with a two-note chart (lane 0 at 200, lane 1 at 400), to read results directly. */
export const small = (state: BeatState = fresh()): BeatState => {
  const chart = [
    { id: 0, lane: 0 as Lane, at: 200 },
    { id: 1, lane: 1 as Lane, at: 400 },
  ];
  const blank = { ...state.seats.p1, judged: [null, null] };
  return { ...state, chart, endTick: 460, seats: { p1: blank, p2: blank } };
};
