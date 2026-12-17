import type { Point } from "../../input/geometry";
import { BALL_RADIUS } from "./constants";
import type { Bumper, Gate, SandPatch, TopCourse, Wall } from "./types";

export const TOP_WIDTH = 100;
export const TOP_HEIGHT = 160;

export interface TopCourseSpec {
  readonly name: string;
  readonly tee: Point;
  readonly hole: Point;
  readonly walls?: readonly (readonly [number, number, number, number])[];
  readonly bumpers?: readonly (readonly [number, number, number])[];
  readonly sand?: readonly (readonly [number, number, number, number])[];
  readonly gate?: Gate;
}

const border = (width: number, height: number): Wall[] => [
  { a: { x: 0, y: 0 }, b: { x: width, y: 0 } },
  { a: { x: width, y: 0 }, b: { x: width, y: height } },
  { a: { x: width, y: height }, b: { x: 0, y: height } },
  { a: { x: 0, y: height }, b: { x: 0, y: 0 } },
];

/** A rectangular course with a wall border; the spec lists the extra pieces. */
export const makeTopCourse = (spec: TopCourseSpec): TopCourse => ({
  plane: "top",
  name: spec.name,
  width: TOP_WIDTH,
  height: TOP_HEIGHT,
  tee: spec.tee,
  hole: spec.hole,
  walls: [
    ...border(TOP_WIDTH, TOP_HEIGHT),
    ...(spec.walls ?? []).map(([ax, ay, bx, by]) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by } })),
  ],
  bumpers: (spec.bumpers ?? []).map(([x, y, r]) => ({ x, y, r })),
  sand: (spec.sand ?? []).map(([x, y, w, h]) => ({ x, y, w, h })),
  gate: spec.gate ?? null,
});

/** The left-right mirror image of a course. */
export const mirrorTop = (course: TopCourse): TopCourse => {
  const flip = (x: number): number => course.width - x;
  const gate = course.gate;
  return {
    ...course,
    tee: { x: flip(course.tee.x), y: course.tee.y },
    hole: { x: flip(course.hole.x), y: course.hole.y },
    walls: course.walls.map((w) => ({
      a: { x: flip(w.a.x), y: w.a.y },
      b: { x: flip(w.b.x), y: w.b.y },
    })),
    bumpers: course.bumpers.map((b): Bumper => ({ ...b, x: flip(b.x) })),
    sand: course.sand.map((s): SandPatch => ({ ...s, x: flip(s.x + s.w) })),
    gate: gate === null ? null : { ...gate, minX: flip(gate.maxX), maxX: flip(gate.minX) },
  };
};

/** Centre x of the gate at a step: a triangle wave, one full cycle per `period` steps. */
export const gateX = (gate: Gate, tick: number): number => {
  const phase = (((tick % gate.period) + gate.period) % gate.period) / gate.period;
  const wave = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  return gate.minX + (gate.maxX - gate.minX) * wave;
};

export const inSand = (course: TopCourse, x: number, y: number): boolean =>
  course.sand.some((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);

const segmentsCross = (p: Point, q: Point, a: Point, b: Point): boolean => {
  const side = (o: Point, u: Point, v: Point): number =>
    (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  const d1 = side(p, q, a);
  const d2 = side(p, q, b);
  const d3 = side(a, b, p);
  const d4 = side(a, b, q);
  return d1 * d2 < 0 && d3 * d4 < 0;
};

const pointSegmentDistance = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** True when a ball at `from` has a straight, unobstructed roll to the hole (the gate is ignored). */
export const clearLine = (course: TopCourse, from: Point): boolean => {
  const hole = course.hole;
  const blocked = course.walls.some((w) => segmentsCross(from, hole, w.a, w.b));
  if (blocked) return false;
  return !course.bumpers.some((b) => pointSegmentDistance(b, from, hole) < b.r + BALL_RADIUS);
};
