import type { BotLevel } from "../../bot/types";
import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { createPuttBot } from "./bot";
import { PUTT_SHOT_CONFIG } from "./config";
import { CHARGE_TICKS } from "./constants";
import { simulateShot, teeSpot } from "./flight";
import { apply, initialState, isLegal, step } from "./rules";
import { aimFor } from "./shot";
import { makeTopCourse } from "./top-course";
import type {
  Course,
  PuttAction,
  PuttConfig,
  PuttState,
  Shot,
  SideConfig,
  TopConfig,
} from "./types";
import { view } from "./view";

/**
 * Test fixtures. Lives next to the tests; the runtime core does not import it. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number) => createRng(seed);

/** Putt Shot rules with the kick input and points: two match holes and one sudden-death hole. */
export const KICK_TEST_CONFIG: SideConfig = {
  ...PUTT_SHOT_CONFIG,
  id: "test-kick",
  input: "angle-power",
  scoring: "kick-points",
  matchHoles: 2,
  suddenDeath: 1,
  angleLimits: { min: 15, max: 75 },
};

/** Plain open holes for the top-down rules: three match holes and two sudden-death holes. */
export const GOLF_TEST_CONFIG: TopConfig = {
  id: "test-golf",
  plane: "top",
  input: "pull",
  scoring: "hole-points",
  matchHoles: 3,
  suddenDeath: 2,
  maxTries: 3,
  missStrokes: 4,
  earlyLead: 2,
  beatTicks: 20,
  angleLimits: null,
  physics: {
    maxSpeed: 120,
    friction: 28,
    restSpeed: 2,
    wallRestitution: 0.7,
    bumperRestitution: 0.9,
    sandFactor: 3,
    holeRadius: 3.6,
    holeSpeed: 70,
  },
  courses: [1, 2, 3, 4, 5].map((n) =>
    makeTopCourse({ name: `plain ${n}`, tee: { x: 50, y: 140 }, hole: { x: 50, y: 30 } }),
  ),
};

export const startState = (config: PuttConfig, seed = 1, firstSeat: Seat = "p1"): PuttState =>
  initialState(config, {
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const advance = (state: PuttState, steps: number): PuttState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = step(next);
  return next;
};

/** Steps until `done` holds (or `limit` steps pass, which fails the test that called it). */
export const runUntil = (
  state: PuttState,
  done: (s: PuttState) => boolean,
  limit = 6000,
): PuttState => {
  let next = state;
  for (let i = 0; i < limit && !done(next); i += 1) next = step(next);
  if (!done(next)) throw new Error("runUntil: the condition never held");
  return next;
};

/** The seat to move submits an action; fails the test when the rules refuse it. */
export const act = (state: PuttState, action: PuttAction): PuttState => {
  if (!isLegal(state, state.turn, action)) {
    throw new Error(`act: ${JSON.stringify(action)} is not legal in stage ${state.stage}`);
  }
  return apply(state, state.turn, action);
};

/** The seat to move plays `shot` through the actions of the game's input (a pull, or a charged kick). */
export const fire = (state: PuttState, shot: Shot): PuttState => {
  const aimed = act(state, { type: "aim", ...aimFor(state.config, shot) });
  if (state.config.input === "pull") return act(aimed, { type: "release" });
  const held = act(aimed, { type: "hold" });
  return act(advance(held, Math.round(shot.power * CHARGE_TICKS)), { type: "release" });
};

/** Runs the flight and the result beat until the next seat may aim, a card shows or the match is over. */
export const settle = (state: PuttState): PuttState =>
  runUntil(state, (s) => s.stage === "aim" || s.stage === "card" || s.stage === "over");

/** Fires `shot` and settles. */
export const shoot = (state: PuttState, shot: Shot): PuttState => settle(fire(state, shot));

/** Runs the hole card so the next hole starts (or the match ends). */
export const nextHole = (state: PuttState): PuttState =>
  runUntil(state, (s) => s.stage === "aim" || s.stage === "over");

const found = new Map<string, Shot | null>();

/**
 * A shot from `from` that drops in the cup (a scan over angles and powers: one degree, one step of
 * the charge meter), or null when the hole cannot be holed in one. `startTick` places the gate.
 */
export const findHolingShot = (
  config: PuttConfig,
  course: Course,
  from: Point,
  startTick = 0,
): Shot | null => {
  const key = `${config.id}|${course.name}|${course.plane === "top" ? course.tee.x : 0}|${startTick}`;
  if (found.has(key)) return found.get(key) ?? null;
  const limits = config.angleLimits ?? { min: 0, max: 359 };
  let hit: Shot | null = null;
  for (let a = limits.min; a <= limits.max && hit === null; a += 1) {
    for (let held = 9; held <= CHARGE_TICKS && hit === null; held += 1) {
      const shot = { angle: (a * Math.PI) / 180, power: held / CHARGE_TICKS };
      if (simulateShot(config, course, from, shot, startTick).end === "holed") hit = shot;
    }
  }
  found.set(key, hit);
  return hit;
};

/** The holing shot for the hole being played, or throws. */
export const holingShot = (state: PuttState): Shot => {
  const course = state.courses[state.hole] as Course;
  const shot = findHolingShot(state.config, course, state.lies[state.turn], state.tick);
  if (shot === null) throw new Error(`no hole in one on ${course.name}`);
  return shot;
};

/** A weak shot that stays short of the hole: it comes to rest and never drops. */
export const DUD: Shot = { angle: Math.PI / 4, power: 0.2 };

/** Plays a whole match: `choose` gives the shot for the seat to move (null to let the clock run out). */
export const playMatch = (
  state: PuttState,
  choose: (state: PuttState) => Shot | null,
  limit = 400,
): PuttState => {
  let next = state;
  for (let i = 0; i < limit && next.stage !== "over"; i += 1) {
    if (next.stage === "aim") {
      const shot = choose(next);
      next = shot === null ? advance(next, 700) : fire(next, shot);
    }
    next = runUntil(next, (s) => s.stage === "aim" || s.stage === "over");
  }
  if (next.stage !== "over") throw new Error("playMatch: the match never ended");
  return next;
};

export const teeOf = (state: PuttState): Point => teeSpot(state.courses[state.hole] as Course);

export interface Drive {
  readonly state: PuttState;
  readonly actions: readonly { seat: string; tick: number; action: PuttAction }[];
}

/** Two bots play a whole match through `isLegal`/`apply`; every action they send must be legal. */
export const driveBots = (
  config: PuttConfig,
  level: BotLevel,
  seed = 1,
  limit = 200_000,
): Drive => {
  let state = startState(config, seed);
  const bots = { p1: createPuttBot(config), p2: createPuttBot(config) };
  const rng = makeRng(seed + 1000);
  const actions: { seat: string; tick: number; action: PuttAction }[] = [];
  for (let i = 0; i < limit && state.stage !== "over"; i += 1) {
    if (state.stage === "aim") {
      const seat = state.turn;
      const action = bots[seat].pick(view(state, seat), rng, level);
      if (action !== null) {
        if (!isLegal(state, seat, action)) {
          throw new Error(`${seat} sent an illegal action ${JSON.stringify(action)}`);
        }
        actions.push({ seat, tick: state.tick, action });
        state = apply(state, seat, action);
      }
    }
    state = step(state);
  }
  return { state, actions };
};
