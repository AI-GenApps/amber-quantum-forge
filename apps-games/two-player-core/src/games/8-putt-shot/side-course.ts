import { SAMPLE_STEP } from "./constants";
import type { SideCourse } from "./types";

// Module-level copies of imports used in hot loops: test runners rewrite imports as property reads,
// which are slow when read millions of times a second.
const STEP = SAMPLE_STEP;

/** A control point of a ground profile: x and the ground y (smaller y is higher ground). */
export type Control = readonly [x: number, y: number];

export interface SideCourseSpec {
  readonly name: string;
  readonly tee: number;
  readonly cup: number;
  readonly width?: number;
  readonly height?: number;
  readonly controls: readonly Control[];
}

export const SIDE_WIDTH = 160;
export const SIDE_HEIGHT = 80;

/**
 * Builds a course from control points: the ground eases (cosine) from each control to the next, so
 * hills are smooth and a step or a wall is a short, steep climb. Sampled every `SAMPLE_STEP`.
 */
export const makeSideCourse = (spec: SideCourseSpec): SideCourse => {
  const width = spec.width ?? SIDE_WIDTH;
  const controls = [...spec.controls].sort((a, b) => a[0] - b[0]);
  if (controls.length < 2) throw new Error(`${spec.name}: a course needs two control points`);
  const heights: number[] = [];
  for (let x = 0; x <= width; x += SAMPLE_STEP) {
    let i = 0;
    while (i < controls.length - 2 && x > (controls[i + 1] as Control)[0]) i += 1;
    const [x0, y0] = controls[i] as Control;
    const [x1, y1] = controls[i + 1] as Control;
    const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
    heights.push(y0 + (y1 - y0) * ((1 - Math.cos(Math.PI * t)) / 2));
  }
  return {
    plane: "side",
    name: spec.name,
    width,
    height: spec.height ?? SIDE_HEIGHT,
    tee: spec.tee,
    cup: spec.cup,
    heights,
  };
};

const sampleIndex = (course: SideCourse, x: number): number => {
  const last = course.heights.length - 2;
  return Math.min(last, Math.max(0, Math.floor(x / STEP)));
};

/** Ground y under x (linear between samples; x outside the course reads the end sample). */
export const groundAt = (course: SideCourse, x: number): number => {
  const i = sampleIndex(course, x);
  const y0 = course.heights[i] as number;
  const y1 = course.heights[i + 1] as number;
  const t = Math.min(1, Math.max(0, (x - i * STEP) / STEP));
  return y0 + (y1 - y0) * t;
};

/** Slope dy/dx of the ground under x (positive: the ground falls to the right). */
export const slopeAt = (course: SideCourse, x: number): number => {
  const i = sampleIndex(course, x);
  return ((course.heights[i + 1] as number) - (course.heights[i] as number)) / STEP;
};
