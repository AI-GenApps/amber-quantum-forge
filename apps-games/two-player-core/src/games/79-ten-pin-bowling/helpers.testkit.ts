import type { Seat } from "../../match/seats";
import { core } from "./index";
import { FULL_RACK } from "./lane";
import { actionOf, rankShots } from "./plan";
import type { BowlAction, BowlState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BowlState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const play = (state: BowlState, seat: Seat, action: BowlAction): BowlState =>
  core.apply(state, seat, action, context);

export const wait = (state: BowlState, steps: number): BowlState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const thrower = (state: BowlState): Seat => {
  const actor = core.actor(state);
  if (actor === null || actor === "both") throw new Error("nobody is rolling");
  return actor;
};

/** A swipe: start x, heading in degrees (right is positive), curvature and swipe speed in points per second. */
export const swipe = (x = 0, degrees = 0, curve = 0, speed = 900): BowlAction => {
  const heading = (degrees * Math.PI) / 180;
  return {
    type: "roll",
    x,
    dx: 120 * Math.sin(heading),
    dy: -120 * Math.cos(heading),
    curve,
    speed,
  };
};

/** The ball goes into the right gutter at once: no pin can fall. */
export const gutterRoll: BowlAction = swipe(14.5, 12);

/** Runs steps until the roll has settled (the beat begins). */
export const settle = (state: BowlState): BowlState => {
  let next = state;
  let guard = 0;
  while (next.stage === "roll") {
    next = wait(next, 1);
    guard += 1;
    if (guard > 5000) throw new Error("the roll did not settle");
  }
  return next;
};

/** Lets the result beat run out; returns the state at the next aim (or the end). */
export const finishBeat = (state: BowlState): BowlState => {
  let next = state;
  while (next.stage === "beat") next = wait(next, 1);
  return next;
};

/** The seat to roll sends the action, the ball runs, the pins settle and the beat ends. */
export const rolled = (state: BowlState, action: BowlAction): BowlState =>
  finishBeat(settle(play(state, thrower(state), action)));

/** A state with the rolls and standing pins of both seats written in, still at an aim. */
export const withRolls = (
  state: BowlState,
  rolls: Partial<Record<Seat, readonly number[]>>,
  seat: Seat = state.seat,
  standing?: readonly boolean[],
): BowlState => ({
  ...state,
  seat,
  stage: "aim",
  stageTick: 0,
  rolls: { p1: rolls.p1 ?? state.rolls.p1, p2: rolls.p2 ?? state.rolls.p2 },
  standing: standing ? { ...state.standing, [seat]: standing } : state.standing,
});

/** A roll that knocks down every pin of a rack (the best of the hard bot's shots, without errors). */
export const clearing = (standing: readonly boolean[]): BowlAction => {
  const best = rankShots(standing, 3, createRng(1))[0];
  if (!best) throw new Error("no shot for this rack");
  return actionOf(best);
};

/** A strike on a full rack. */
export const strike = (): BowlAction => clearing(FULL_RACK);

/** The pins of a rack by slot: only these stand. */
export const rackWith = (...slots: number[]): boolean[] =>
  Array.from({ length: 10 }, (_, slot) => slots.includes(slot));

const zeros = (count: number): number[] => Array.from({ length: count }, () => 0);

/** Both cards hold `frames` gutter frames (two zero rolls each); `seat` is to roll the next frame on a full rack. */
export const cardsAt = (frames: number, seat: Seat = "p1", firstSeat: Seat = seat): BowlState =>
  withRolls(
    { ...fresh(1, firstSeat), standing: { p1: FULL_RACK, p2: FULL_RACK } },
    { p1: zeros(frames * 2), p2: zeros(frames * 2) },
    seat,
  );
