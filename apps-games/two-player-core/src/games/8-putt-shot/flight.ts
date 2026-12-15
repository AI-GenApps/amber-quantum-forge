import type { Point } from "../../input/geometry";
import { aimVelocity } from "../../kits/aim/aim";
import {
  BALL_RADIUS,
  MAX_FLIGHT_TICKS,
  NUDGE_DISTANCE,
  norm,
  STALL_DISTANCE,
  STALL_TICKS,
  SUBSTEPS,
} from "./constants";
import { groundAt } from "./side-course";
import { type Flags, type SubEnd, sideSubstep } from "./side-physics";
import { gateX } from "./top-course";
import { resolveTop, topSubstep } from "./top-physics";
import type {
  Ball,
  Course,
  FlightState,
  PuttConfig,
  Shot,
  SidePhysics,
  TopCourse,
  TopPhysics,
} from "./types";

// Module-level copies of imports used in hot loops: test runners rewrite imports as property reads,
// which are slow when read millions of times a second.
const SUB = SUBSTEPS;
const len = norm;
const gateAt = gateX;
const sideStep = sideSubstep;
const topStep = topSubstep;

/** One 1/60 s step of a ball, in place: `SUB` physics substeps. `tick` places the gate. */
const advanceInPlace = (
  config: PuttConfig,
  course: Course,
  b: Ball,
  tick: number,
  flags: Flags,
): SubEnd => {
  let end: SubEnd = null;
  for (let i = 0; i < SUB && end === null; i += 1) {
    end =
      course.plane === "side"
        ? sideStep(config.physics as SidePhysics, course, b, flags)
        : topStep(
            config.physics as TopPhysics,
            course,
            b,
            course.gate === null ? null : gateAt(course.gate, tick),
            flags,
          );
  }
  return end;
};

/** Where a ball rests on a hole's tee. */
export const teeSpot = (course: Course): Point =>
  course.plane === "side"
    ? { x: course.tee, y: groundAt(course, course.tee) - BALL_RADIUS }
    : course.tee;

/** The cup or hole centre. */
export const cupSpot = (course: Course): Point =>
  course.plane === "side"
    ? { x: course.cup, y: groundAt(course, course.cup) - BALL_RADIUS }
    : course.hole;

export const startFlight = (config: PuttConfig, from: Point, shot: Shot): FlightState => {
  const v = aimVelocity(shot, config.physics.maxSpeed);
  return {
    ball: { x: from.x, y: from.y, vx: v.x, vy: v.y, grounded: false },
    ticks: 0,
    anchor: from,
    lip: false,
    nudged: false,
  };
};

/** A ball that has not moved for `STALL_TICKS` steps is nudged toward the hole and stops. */
const nudged = (course: TopCourse, config: PuttConfig, ball: Ball): Ball => {
  const dx = course.hole.x - ball.x;
  const dy = course.hole.y - ball.y;
  const length = len(dx, dy) || 1;
  const moved: Ball = {
    x: ball.x + (dx / length) * NUDGE_DISTANCE,
    y: ball.y + (dy / length) * NUDGE_DISTANCE,
    vx: 0,
    vy: 0,
    grounded: false,
  };
  resolveTop(config.physics as TopPhysics, course, moved, null);
  return moved;
};

/** A flight being run in place: the ball plus the counters `FlightState` keeps. */
interface Run {
  ball: Ball;
  ticks: number;
  anchor: Point;
  lip: boolean;
  nudged: boolean;
}

type FlightEnd = "holed" | "rest" | "out" | null;

/** One step of a run. The core and every bot simulation share it. */
const stepRun = (config: PuttConfig, course: Course, run: Run, tick: number): FlightEnd => {
  const flags: Flags = { lip: false };
  let end: SubEnd = advanceInPlace(config, course, run.ball, tick, flags);
  run.ticks += 1;
  run.lip = run.lip || flags.lip;
  if (end === null && run.ticks % STALL_TICKS === 0) {
    const { ball, anchor } = run;
    if (course.plane === "top" && len(ball.x - anchor.x, ball.y - anchor.y) < STALL_DISTANCE) {
      run.ball = nudged(course, config, ball);
      run.nudged = true;
      end = "rest";
    } else {
      run.anchor = { x: ball.x, y: ball.y };
    }
  }
  if (end === null && run.ticks >= MAX_FLIGHT_TICKS) end = "rest";
  return end;
};

export interface Stepped {
  readonly flight: FlightState;
  readonly end: FlightEnd;
}

/** One step of a flight held in the game state (the state is not changed). */
export const stepFlight = (
  config: PuttConfig,
  course: Course,
  flight: FlightState,
  tick: number,
): Stepped => {
  const run: Run = { ...flight, ball: { ...flight.ball } };
  const end = stepRun(config, course, run, tick);
  return { flight: run, end };
};

export interface SimResult {
  readonly end: "holed" | "rest" | "out";
  readonly pos: Point;
  readonly ticks: number;
  readonly lip: boolean;
  readonly nudged: boolean;
}

/**
 * Flies one shot to its end with the same step the core uses; `startTick` is the core step at which
 * the ball is released (it places the gate). `path` collects the ball position every step.
 */
export const simulateShot = (
  config: PuttConfig,
  course: Course,
  from: Point,
  shot: Shot,
  startTick: number,
  path?: Point[],
): SimResult => {
  const run: Run = { ...startFlight(config, from, shot) };
  for (let i = 0; ; i += 1) {
    const end = stepRun(config, course, run, startTick + i);
    path?.push({ x: run.ball.x, y: run.ball.y });
    if (end !== null) {
      const pos = end === "holed" ? cupSpot(course) : { x: run.ball.x, y: run.ball.y };
      return { end, pos, ticks: run.ticks, lip: run.lip, nudged: run.nudged };
    }
  }
};
