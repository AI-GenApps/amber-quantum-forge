import type { Seat } from "../../match/seats";
import { core, type HammerState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): HammerState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const wait = (state: HammerState, steps: number, seed = 5): HammerState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const tap = (state: HammerState, seat: Seat): HammerState =>
  core.apply(state, seat, { type: "tap" }, { rng: createRng(0) });

/** A swing where both needles are placed on the given path positions (start of a swing). */
export const withPos = (state: HammerState, p1: number, p2: number): HammerState => ({
  ...state,
  pos: { p1, p2 },
});

/** Path position of an angle on the up-going pass. */
export const posOf = (angle: number): number => angle + 60;

/** Plays a whole round where each seat strikes at the given path positions per swing (needles frozen by striking at once). */
export const strikeBoth = (state: HammerState, a1: number, a2: number): HammerState => {
  const placed = withPos(state, posOf(a1), posOf(a2));
  return tap(tap(placed, "p1"), "p2");
};

/** Runs the result beat out so the next swing (or the decision) arrives. */
export const pastBeat = (state: HammerState, seed = 7): HammerState => wait(state, 72, seed);
