import type { Seat } from "../../match/seats";
import { core, type Fish, type Jelly, type Pond, type ReelState, type TapAction } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): ReelState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const tap = (state: ReelState, seat: Seat): ReelState =>
  core.apply(state, seat, { type: "tap" }, context);

export const send = (state: ReelState, seat: Seat, action: TapAction): ReelState =>
  core.apply(state, seat, action, context);

export const wait = (state: ReelState, steps: number): ReelState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const still = (id: number, x: number, y: number, big = false): Fish => ({
  id,
  x,
  y,
  vx: 0,
  big,
});

export const blob = (x: number, y: number): Jelly => ({ x, y, vx: 0 });

/** A round where the swing is straight ahead at step 0 and `seat`'s pond holds exactly these. */
export const withPond = (seat: Seat, patch: Partial<Pond>, seed = 1): ReelState => {
  const state = { ...fresh(seed), swing: 0 };
  const angler = state.seats[seat];
  return {
    ...state,
    seats: { ...state.seats, [seat]: { ...angler, pond: { ...angler.pond, ...patch } } },
  };
};

export const empty = { fish: [], jelly: [] } as const;

/** Taps `seat` `count` times, two steps apart (the fastest the cap allows). */
export const mash = (state: ReelState, seat: Seat, count: number): ReelState => {
  let next = state;
  for (let i = 0; i < count; i += 1) next = wait(tap(next, seat), 2);
  return next;
};
