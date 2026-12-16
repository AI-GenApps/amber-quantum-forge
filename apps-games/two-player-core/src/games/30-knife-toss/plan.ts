import {
  EASE_TICKS,
  FLIP_MAX_TICKS,
  FLIP_MIN_TICKS,
  OBSTACLES,
  SEPARATION,
  STEPS_PER_SECOND,
} from "./constants";
import type { Blade } from "./types";

/** A number in [0, 1) that depends only on the plan and two indexes. */
export const unit = (plan: number, a: number, b = 0): number => {
  let h = Math.imul(plan ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(a + 1, 0xc2b2ae35);
  h ^= Math.imul(b + 7, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

export const normalise = (angle: number): number => ((angle % 360) + 360) % 360;

/** Smallest distance between two angles, 0 to 180. */
export const angularDistance = (a: number, b: number): number => {
  const d = Math.abs(normalise(a) - normalise(b));
  return d > 180 ? 360 - d : d;
};

/** Steps from one flip to the next: 3 to 5 seconds, seeded. */
export const flipInterval = (plan: number, index: number): number =>
  Math.round(FLIP_MIN_TICKS + unit(plan, 1000, index) * (FLIP_MAX_TICKS - FLIP_MIN_TICKS));

/** The three obstacle blades of log number `stage`, at least `SEPARATION` apart. */
export const obstaclesFor = (plan: number, stage: number): readonly Blade[] => {
  const found: Blade[] = [];
  for (let i = 0; i < OBSTACLES; i += 1) {
    let angle = (i * 360) / OBSTACLES;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidate = unit(plan, stage * 100 + i, attempt) * 360;
      if (found.every((blade) => angularDistance(blade.angle, candidate) >= SEPARATION)) {
        angle = candidate;
        break;
      }
    }
    found.push({ angle, owner: null });
  }
  return found;
};

/** Share of full speed at a step of a flip: 1 before it, through 0 in the middle, to -1 after it. */
export const easeFactor = (sinceStart: number): number =>
  Math.cos((Math.min(sinceStart, EASE_TICKS) / EASE_TICKS) * Math.PI);

export const degreesPerStep = (omega: number): number => omega / STEPS_PER_SECOND;
