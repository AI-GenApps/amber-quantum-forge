import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { BullseyeAction, BullseyeState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BullseyeState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A round with no wind and no sway phase: an arrow fired at once lands exactly at half the drag. */
export const calm = (seed = 1, firstSeat: Seat = "p1"): BullseyeState => {
  const state = fresh(seed, firstSeat);
  return {
    ...state,
    winds: state.winds.map(() => 0),
    phases: state.phases.map(() => ({ x: 0, y: 0 })),
  };
};

const context = { rng: createRng(0) };

export const play = (state: BullseyeState, seat: Seat, action: BullseyeAction): BullseyeState =>
  core.apply(state, seat, action, context);

export const wait = (state: BullseyeState, steps: number): BullseyeState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const shooterOf = (state: BullseyeState): Seat => {
  const actor = core.actor(state);
  if (actor === null || actor === "both") throw new Error("nobody is aiming");
  return actor;
};

/** The aiming seat drags `dx, dy` and releases at once. In a calm round the arrow lands at half of it. */
export const loose = (state: BullseyeState, dx: number, dy = 0): BullseyeState => {
  const seat = shooterOf(state);
  return play(play(state, seat, { type: "aim", dx, dy }), seat, { type: "release" });
};

/** Lets the result beat run out; returns the state at the next aim (or the end). */
export const finishBeat = (state: BullseyeState): BullseyeState => {
  let next = state;
  while (next.phase === "beat") next = wait(next, 1);
  return next;
};

/** Looses an arrow and runs the beat. */
export const shotThrough = (state: BullseyeState, dx: number, dy = 0): BullseyeState =>
  finishBeat(loose(state, dx, dy));

/** Plays regulation: seat 1 and seat 2 each land arrows at the given drags, in firing order. */
export const playRegulation = (state: BullseyeState, drags: readonly number[]): BullseyeState =>
  drags.reduce((next, dx) => shotThrough(next, dx), state);
