import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { AIM_TICKS, FLIGHT_TICKS } from "./constants";
import { core } from "./index";
import { swipeToLand } from "./toss";
import type { Cup, CupAction, CupState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): CupState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

const ctx = (seed = 9) => ({ rng: makeRng(seed) });

export const play = (state: CupState, seat: Seat, action: CupAction, seed = 9): CupState =>
  core.apply(state, seat, action, ctx(seed));

export const wait = (state: CupState, steps: number): CupState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx()) ?? next;
  return next;
};

/** Lets the beat after a ball run out. */
export const finishBeat = (state: CupState): CupState => wait(state, FLIGHT_TICKS);

/** Lets the aim timer run out: the ball is lost. */
export const letTimerRun = (state: CupState): CupState => wait(state, AIM_TICKS);

/** Replaces the standing cups of a seat. */
export const withCups = (state: CupState, seat: Seat, cups: readonly Cup[]): CupState => ({
  ...state,
  cups: { ...state.cups, [seat]: cups },
});

/** A ball thrown by whoever throws now that lands exactly at (x, y). */
export const throwAt = (state: CupState, x: number, y: number, seed = 9): CupState => {
  const seat = state.turn;
  return play(state, seat, swipeToLand({ x, y }), seed);
};

/** Takes the first standing cup of the throwing seat with a perfect throw and runs the beat. */
export const clearOne = (state: CupState): CupState => {
  const cup = state.cups[state.turn][0];
  if (!cup) throw new Error("no cup to clear");
  return finishBeat(throwAt(state, cup.x, cup.y));
};

/** Misses on purpose (lands short of the cups) and runs the beat. */
export const missOne = (state: CupState): CupState => finishBeat(throwAt(state, 5, 150));

/** A fake generator that returns the given floats in order, for rim deflections. */
export const scripted = (...values: number[]): Rng => {
  let i = 0;
  const next = () => values[i++ % values.length] as number;
  return {
    next,
    float: (min: number, max: number) => min + (max - min) * next(),
  } as unknown as Rng;
};
