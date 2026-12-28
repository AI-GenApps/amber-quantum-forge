import type { Seat } from "../../match/seats";
import { core, type PalmState, READY_STEPS } from "./index";
import { initPalm } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

/** A fresh game with `firstSeat` attacking first (the real start tosses a coin for it). */
export const fresh = (firstSeat: Seat = "p1", _seed = 1): PalmState => initPalm(firstSeat);

const context = { rng: createRng(0) };

export const tap = (state: PalmState, seat: Seat): PalmState =>
  core.apply(state, seat, { type: "tap" }, context);

export const wait = (state: PalmState, steps: number): PalmState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Runs the ready beat, so the exchange clock reads 0. */
export const goLive = (state: PalmState): PalmState => wait(state, READY_STEPS);

/**
 * Plays one exchange from its ready beat: the attacker slaps on live step `slap` and the defender
 * dodges on live step `dodge` (either may be null), then runs until the verdict. Returns the state
 * on the first step of the result beat.
 */
export const exchange = (
  start: PalmState,
  taps: { readonly slap?: number | null; readonly dodge?: number | null },
): PalmState => {
  let state = goLive(start);
  const defender: Seat = state.attacker === "p1" ? "p2" : "p1";
  for (let guard = 0; guard < 400 && state.phase === "live"; guard += 1) {
    if (taps.slap === state.phaseTick) state = tap(state, state.attacker);
    if (taps.dodge === state.phaseTick) state = tap(state, defender);
    state = wait(state, 1);
  }
  return state;
};
