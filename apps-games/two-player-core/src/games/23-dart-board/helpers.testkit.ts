import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import { fingerFor } from "./plan";
import type { DartAction, DartState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1", options = {}): DartState =>
  core.init({ seed, options, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A round with no hand sway: a dart released at once lands exactly where the finger puts the sight. */
export const calm = (seed = 1, firstSeat: Seat = "p1", options = {}): DartState => {
  const state = fresh(seed, firstSeat, options);
  return { ...state, phases: state.phases.map(() => ({ x: 0, y: 0 })) };
};

const context = { rng: createRng(0) };

export const play = (state: DartState, seat: Seat, action: DartAction): DartState =>
  core.apply(state, seat, action, context);

export const wait = (state: DartState, steps: number): DartState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const thrower = (state: DartState): Seat => {
  const actor = core.actor(state);
  if (actor === null || actor === "both") throw new Error("nobody is aiming");
  return actor;
};

/** The aiming seat puts its sight at a board point and lets go at once (the sway is zero in a calm round). */
export const throwAt = (state: DartState, point: Point): DartState => {
  const seat = thrower(state);
  const finger = fingerFor(point);
  // press first with a long drag so a near-centre aim is not cancelled
  const pressed = play(state, seat, { type: "aim", dx: 60, dy: 0 });
  return play(play(pressed, seat, { type: "aim", ...finger }), seat, { type: "release" });
};

/** Lets the result beat run out; returns the state at the next aim (or the end). */
export const finishBeat = (state: DartState): DartState => {
  let next = state;
  while (next.phase === "beat") next = wait(next, 1);
  return next;
};

/** Throws a dart at a point and runs its beat. */
export const dart = (state: DartState, point: Point): DartState =>
  finishBeat(throwAt(state, point));
