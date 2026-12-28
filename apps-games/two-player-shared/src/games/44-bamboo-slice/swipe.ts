import type { Point } from "@web-games/two-player-core";

export interface Sample extends Point {
  readonly t: number;
}

/** What the core's `swipe` action carries (pixels in the seat frame, pixels per second). */
export interface SwipeRead {
  readonly dx: number;
  readonly dy: number;
  readonly curve: number;
  readonly speed: number;
}

/**
 * The sideways bow of a swipe is the deviation of its middle from the straight chord, over the
 * chord length. A hand bows a short swipe by about a quarter at most, so the ratio is scaled
 * before it is clamped to -1..1; a straight swipe stays 0.
 */
export const CURVE_GAIN = 3;
/** Speed is the fastest stretch of this many milliseconds, so a slow wind-up does not count. */
const SPEED_WINDOW_MS = 100;
/** Shorter spans are timed as this long, so two events in one tick do not read as infinite speed. */
const MIN_SPAN_S = 0.008;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The sample at half the path length. */
const middleOf = (samples: readonly Sample[]): Sample => {
  let total = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1] as Sample;
    const b = samples[i] as Sample;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  let run = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1] as Sample;
    const b = samples[i] as Sample;
    run += Math.hypot(b.x - a.x, b.y - a.y);
    if (run >= total / 2) return b;
  }
  return samples[samples.length - 1] as Sample;
};

const peakSpeed = (samples: readonly Sample[]): number => {
  let peak = 0;
  let from = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const now = samples[i] as Sample;
    while (from < i - 1 && now.t - (samples[from] as Sample).t > SPEED_WINDOW_MS) from += 1;
    const then = samples[from] as Sample;
    const span = Math.max(MIN_SPAN_S, (now.t - then.t) / 1000);
    peak = Math.max(peak, Math.hypot(now.x - then.x, now.y - then.y) / span);
  }
  return peak;
};

/** Reads a finished swipe, or null when the finger never moved. */
export const readSwipe = (samples: readonly Sample[]): SwipeRead | null => {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last || samples.length < 2) return null;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const chord = Math.hypot(dx, dy);
  if (chord === 0) return null;
  const mid = middleOf(samples);
  // The right-hand normal of the chord: for a swipe straight up (0, -1) it is +x.
  const side = ((mid.x - first.x) * -dy + (mid.y - first.y) * dx) / chord;
  return { dx, dy, curve: clamp((side / chord) * CURVE_GAIN, -1, 1), speed: peakSpeed(samples) };
};
