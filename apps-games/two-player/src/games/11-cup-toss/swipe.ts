import type { GestureSink, Point } from "@web-games/two-player-core";

/** One pointer position of a swipe in the seat's own frame, with its time in milliseconds. */
export interface SwipeSample extends Point {
  readonly t: number;
}

/** A finished swipe as the cores take it: the vector (up is negative y) and the speed in points a second. */
export interface Swipe {
  readonly dx: number;
  readonly dy: number;
  readonly speed: number;
}

/** The speed is read over the last stretch of the swipe, so a flick counts and a slow drag then rest does not. */
export const SPEED_WINDOW_MS = 120;
/** Shortest time a speed is measured over, so two events in one frame do not read as infinite. */
const MIN_SPAN_MS = 16;
/** The ghost path follows the finger for this many points of path, no further. */
export const GHOST_LENGTH = 70;
const MAX_SAMPLES = 48;

/** The swipe a run of samples makes: start to end vector, speed over the last window. Null with no samples. */
export const measureSwipe = (samples: readonly SwipeSample[]): Swipe | null => {
  const first = samples[0];
  const end = samples[samples.length - 1];
  if (!first || !end) return null;
  const from = samples.find((sample) => sample.t >= end.t - SPEED_WINDOW_MS) ?? first;
  const span = Math.max(MIN_SPAN_MS, end.t - from.t);
  const speed = (Math.hypot(end.x - from.x, end.y - from.y) / span) * 1000;
  return { dx: end.x - first.x, dy: end.y - first.y, speed };
};

/** The first stretch of the path (up to `GHOST_LENGTH` points long), for the thin ghost line. */
export const ghostPath = (samples: readonly SwipeSample[]): readonly Point[] => {
  const out: Point[] = [];
  let used = 0;
  let prev: SwipeSample | undefined;
  for (const sample of samples) {
    if (prev) {
      const step = Math.hypot(sample.x - prev.x, sample.y - prev.y);
      if (used + step > GHOST_LENGTH) {
        const share = step === 0 ? 0 : (GHOST_LENGTH - used) / step;
        out.push({
          x: prev.x + (sample.x - prev.x) * share,
          y: prev.y + (sample.y - prev.y) * share,
        });
        return out;
      }
      used += step;
    }
    out.push({ x: sample.x, y: sample.y });
    prev = sample;
  }
  return out;
};

export interface SwipeSinkOptions {
  /** Whether a touch that lands here may start a swipe (the lower part of the seat). */
  canStart(point: Point): boolean;
  /** The ghost path so far; an empty list when the swipe is over. */
  onTrail(path: readonly Point[]): void;
  /** A finger lifted after a swipe that started. */
  onSwipe(swipe: Swipe): void;
}

/** One finger swipes at a time; a second finger of the same seat is ignored until the first lifts. */
export const createSwipeSink = (options: SwipeSinkOptions): GestureSink => {
  let active: number | null = null;
  let samples: SwipeSample[] = [];
  const end = (): void => {
    active = null;
    samples = [];
    options.onTrail([]);
  };
  const add = (point: Point, t: number): void => {
    samples.push({ x: point.x, y: point.y, t });
    if (samples.length > MAX_SAMPLES) samples.splice(1, 1);
  };
  return {
    down(id, point, time) {
      if (active !== null || !options.canStart(point)) return;
      active = id;
      samples = [];
      add(point, time);
      options.onTrail(ghostPath(samples));
    },
    move(id, point, time) {
      if (id !== active) return;
      add(point, time);
      options.onTrail(ghostPath(samples));
    },
    up(id, point, time) {
      if (id !== active) return;
      add(point, time);
      const swipe = measureSwipe(samples);
      end();
      if (swipe) options.onSwipe(swipe);
    },
    cancel(id) {
      if (id === active) end();
    },
  };
};
