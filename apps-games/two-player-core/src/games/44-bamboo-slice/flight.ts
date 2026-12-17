import type { Point } from "../../input/geometry";
import { clamp, degToRad } from "../../kits/aim/aim";
import {
  CANE_COUNT,
  CANE_PITCH,
  CANE_W,
  CANE_X0,
  FIELD_W,
  HEADING_MAX_DEG,
  MAX_CUT,
  MIN_SWIPE,
  MIN_SWIPE_SPEED,
  SPIN_SHIFT,
  STAR_RADIUS,
  STAR_START,
  TRIP,
} from "./constants";
import type { CaneRow, SwipeAction, Throw } from "./types";

const HEADING_MAX = degToRad(HEADING_MAX_DEG);

/** Whether a swipe is a throw: finite, upward, long enough and (when timed) fast enough. */
export const isThrowingSwipe = (action: SwipeAction): boolean => {
  const { dx, dy, curve, speed } = action;
  if (![dx, dy, curve].every(Number.isFinite)) return false;
  if (dy >= 0 || Math.hypot(dx, dy) < MIN_SWIPE) return false;
  return speed === undefined || (Number.isFinite(speed) && speed >= MIN_SWIPE_SPEED);
};

/** The heading is the swipe direction from straight up, clamped to the allowed cone. */
export const headingOf = (dx: number, dy: number): number =>
  clamp(Math.atan2(dx, -dy), -HEADING_MAX, HEADING_MAX);

/** Sideways offset from the rest circle after `s` (0 to 1) of the trip, in units. */
export const offsetAt = (heading: number, spin: number, s: number): number =>
  Math.tan(heading) * TRIP * s + spin * SPIN_SHIFT * s * s;

/** Where the star is after `s` of the trip, in the thrower's frame. */
export const starAt = (heading: number, spin: number, s: number): Point => ({
  x: STAR_START.x + offsetAt(heading, spin, s),
  y: STAR_START.y - TRIP * s,
});

/** The star's path as `count + 1` evenly spaced points, for drawing and for tests. */
export const flightPath = (heading: number, spin: number, count = 10): readonly Point[] =>
  Array.from({ length: count + 1 }, (_, i) => starAt(heading, spin, i / count));

export const crossingX = (heading: number, spin: number): number => starAt(heading, spin, 1).x;

/** The span of cane `index` along its row. */
export const caneSpan = (index: number): { left: number; right: number } => {
  const left = CANE_X0 + index * CANE_PITCH;
  return { left, right: left + CANE_W };
};

export const caneCentre = (index: number): number => caneSpan(index).left + CANE_W / 2;

/**
 * The standing canes the star cuts when it crosses the row line at `x`: every cane whose span
 * overlaps the star's radius, at most the two nearest to its centre. `targets` is the rival's row
 * as the thrower sees it.
 */
export const canesCutAt = (targets: CaneRow, x: number): readonly number[] => {
  if (x < 0 || x > FIELD_W) return [];
  const hit: number[] = [];
  for (let i = 0; i < CANE_COUNT; i += 1) {
    const { left, right } = caneSpan(i);
    if (targets[i] && left < x + STAR_RADIUS && right > x - STAR_RADIUS) hit.push(i);
  }
  hit.sort((a, b) => Math.abs(caneCentre(a) - x) - Math.abs(caneCentre(b) - x) || a - b);
  return hit.slice(0, MAX_CUT).sort((a, b) => a - b);
};

/** The throw a (heading, spin) pair makes against a row of targets. */
export const throwAgainst = (targets: CaneRow, heading: number, spin: number): Throw => {
  const h = clamp(heading, -HEADING_MAX, HEADING_MAX);
  const s = clamp(spin, -1, 1);
  const crossX = crossingX(h, s);
  const out = crossX < 0 || crossX > FIELD_W;
  return { heading: h, spin: s, crossX, out, cut: canesCutAt(targets, crossX) };
};

/** The swipe a finger would make for a heading and spin; bots and tests use it. */
export const swipeFor = (heading: number, spin: number): SwipeAction => ({
  type: "swipe",
  dx: Math.sin(heading) * 100,
  dy: -Math.cos(heading) * 100,
  curve: spin,
  speed: 600,
});
