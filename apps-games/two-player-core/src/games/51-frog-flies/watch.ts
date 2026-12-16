import { EDGE_Y, OUT_PER_TICK, SLIDE_MAX, SLIDE_MIN } from "./constants";
import { flyAfter } from "./fly";
import type { FrogFliesView, Mover } from "./types";

/** One sample of the fly, as the bot saw it at `tick`. */
export interface Sample {
  readonly tick: number;
  readonly fly: Mover;
}

/**
 * What a bot knows about the fly: samples it reads `delay` steps late (its reaction time), and the
 * step at which it last saw the fly turn (a velocity that straight flight with bounces cannot explain).
 * It never sees the turn schedule, only the heading it has now.
 */
export interface FlyWatch {
  observe(view: FrogFliesView, delay: number): void;
  /** The delayed sample, or null when the fly is out or not yet read. */
  seen(): Sample | null;
  /** The step of the last observed turn. */
  turnedAt(): number;
  reset(): void;
}

const SAME = 1e-6;

export const createFlyWatch = (): FlyWatch => {
  let queue: Sample[] = [];
  let seen: Sample | null = null;
  let turnedAt = 0;
  const reset = (): void => {
    queue = [];
    seen = null;
    turnedAt = 0;
  };
  return {
    reset,
    seen: () => seen,
    turnedAt: () => turnedAt,
    observe(view, delay) {
      const last = queue[queue.length - 1];
      if (last !== undefined && view.tick < last.tick) reset();
      if (!view.fly.present) {
        queue = [];
        seen = null;
        turnedAt = view.tick;
        return;
      }
      if (queue[queue.length - 1]?.tick !== view.tick) {
        const { x, y, vx, vy } = view.fly;
        queue.push({ tick: view.tick, fly: { x, y, vx, vy } });
      }
      while (queue.length > 0 && (queue[0] as Sample).tick <= view.tick - delay) {
        const next = queue.shift() as Sample;
        if (seen === null) {
          turnedAt = next.tick;
        } else {
          const expected = flyAfter(seen.fly, next.tick - seen.tick);
          if (Math.abs(expected.vx - next.fly.vx) + Math.abs(expected.vy - next.fly.vy) > SAME) {
            turnedAt = next.tick;
          }
        }
        seen = next;
      }
    },
  };
};

export interface Aim {
  /** Where the fly will be when a tongue shot now reaches its row. */
  readonly x: number;
  /** Steps the tongue needs to get there. */
  readonly ticks: number;
}

/** Extrapolates the delayed sample to now, then to the moment a shot fired now would arrive. */
export const aimAt = (view: FrogFliesView, watch: FlyWatch): Aim | null => {
  const sample = watch.seen();
  if (sample === null) return null;
  const now = flyAfter(sample.fly, view.tick - sample.tick);
  let ticks = 0;
  let there = now;
  for (let i = 0; i < 3; i += 1) {
    ticks = Math.ceil(Math.abs(EDGE_Y.p1 - there.y) / OUT_PER_TICK);
    there = flyAfter(now, ticks);
  }
  return { x: there.x, ticks };
};

const clampX = (x: number): number => Math.min(SLIDE_MAX, Math.max(SLIDE_MIN, x));

/** Where to slide to get out of a tongue's line: 16 to either side of it, the nearer free side. */
export const dodgeTarget = (meX: number, tongueX: number): number => {
  const left = clampX(tongueX - 16);
  const right = clampX(tongueX + 16);
  const leftClear = Math.abs(left - tongueX);
  const rightClear = Math.abs(right - tongueX);
  if (leftClear !== rightClear) return leftClear > rightClear ? left : right;
  return Math.abs(left - meX) <= Math.abs(right - meX) ? left : right;
};
