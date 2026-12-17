import type { Point } from "../../input/geometry";
import { pointOnSector, segmentAt } from "./board";
import { SECTOR_COUNT, SIGHT_GAIN } from "./constants";
import type { Segment } from "./types";

/** Radii (board units) at the middle of each ring a bot may aim at. */
export const AIM_RADII = [13, 23.5, 30.5, 38] as const;

/** Every spot a bot may aim at: four rings of every sector, plus the outer bull and the bull. */
export const AIM_SPOTS: readonly Point[] = [
  ...Array.from({ length: SECTOR_COUNT }, (_, slot) =>
    AIM_RADII.map((radius) => pointOnSector(slot, radius)),
  ).flat(),
  { x: 0, y: -2.8 },
  { x: 0, y: 0 },
];

/** The treble 20 spot, the bot's default aim far from the finish. */
export const TREBLE_TWENTY: Point = pointOnSector(0, 23.5);

/** Scores that one dart can finish exactly: every single, double and treble, the outer bull and bull. */
export const FINISHES: ReadonlySet<number> = new Set([
  ...Array.from({ length: 20 }, (_, i) => i + 1),
  ...Array.from({ length: 20 }, (_, i) => (i + 1) * 2),
  ...Array.from({ length: 20 }, (_, i) => (i + 1) * 3),
  25,
  50,
]);

/** Sample offsets around an aim: the centre, a ring at one spread and a ring at two, with weights. */
const RING = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4);
export const SPREAD: readonly {
  readonly x: number;
  readonly y: number;
  readonly weight: number;
}[] = [
  { x: 0, y: 0, weight: 2 },
  ...RING.map((a) => ({ x: Math.cos(a), y: Math.sin(a), weight: 1 })),
  ...RING.map((a) => ({ x: 2 * Math.cos(a), y: 2 * Math.sin(a), weight: 0.5 })),
];

export interface PlanContext {
  readonly remaining: number;
  /** Points already scored this turn: a bust loses them. */
  readonly turnScore: number;
}

/** How good it is to land on `segment`: progress, a finish, an easy leave, minus the cost of a bust. */
export const utility = (segment: Segment, context: PlanContext): number => {
  const after = context.remaining - segment.value;
  if (after < 0) return -60 - context.turnScore;
  if (after === 0) return 1000;
  const leave = FINISHES.has(after) ? 28 : after <= 60 ? -6 : 0;
  return segment.value + leave;
};

/** Expected utility of aiming at `spot` when darts scatter by about `spread` units. */
export const expectedUtility = (spot: Point, spread: number, context: PlanContext): number => {
  let sum = 0;
  let weights = 0;
  for (const sample of SPREAD) {
    const landing = { x: spot.x + sample.x * spread, y: spot.y + sample.y * spread };
    sum += sample.weight * utility(segmentAt(landing), context);
    weights += sample.weight;
  }
  return sum / weights;
};

/** The finger offset that puts the sight (before sway) at a board point. */
export const fingerFor = (point: Point): { dx: number; dy: number } => ({
  dx: point.x / SIGHT_GAIN,
  dy: point.y / SIGHT_GAIN,
});
