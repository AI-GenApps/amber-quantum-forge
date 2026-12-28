import type { RollAction } from "@web-games/two-player-core/games/79-ten-pin-bowling";

/** One finger sample in the seat's frame: pixels and milliseconds. */
export interface Sample {
  readonly x: number;
  readonly y: number;
  readonly t: number;
}

/** A finger shorter than this much travel has not started to swipe yet (pixels). */
const MOVING = 4;
/** Fastest a swipe can be timed: events that arrive together are read as 16 ms apart. */
const MIN_DURATION_MS = 16;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/**
 * The curvature of a swipe: how far the middle of the path lies from the straight line between its
 * ends, divided by that line's length, signed so that a path which bends to the right at the end
 * (its middle lies to the left of the chord) is positive, as the lane's hook is. Clamped -1 to 1.
 */
export const curvatureOf = (samples: readonly Sample[]): number => {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last || samples.length < 3) return 0;
  const cx = last.x - first.x;
  const cy = last.y - first.y;
  const chord = Math.hypot(cx, cy);
  if (chord < 1) return 0;
  // the sample half way along the path by length
  let total = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i];
    if (a && b) total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  let run = 0;
  let mid = first;
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i];
    if (!a || !b) continue;
    run += Math.hypot(b.x - a.x, b.y - a.y);
    if (run >= total / 2) {
      mid = b;
      break;
    }
  }
  const right = (cx * (mid.y - first.y) - cy * (mid.x - first.x)) / chord;
  const curve = clamp(-right / chord, -1, 1);
  return curve === 0 ? 0 : curve;
};

/** Points per second over the moving part of the swipe (from where the finger set off to the lift). */
export const speedOf = (samples: readonly Sample[]): number => {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last) return 0;
  // the swipe starts at the last sample before the finger really moved
  const at = samples.findIndex((s) => Math.hypot(s.x - first.x, s.y - first.y) >= MOVING);
  const moving = samples[Math.max(0, at - 1)] ?? first;
  const length = Math.hypot(last.x - moving.x, last.y - moving.y);
  const seconds = Math.max(MIN_DURATION_MS, last.t - moving.t) / 1000;
  return length / seconds;
};

/** The roll a finished swipe makes: ball start `x` (lane units), the chord, curvature and speed. */
export const rollOf = (x: number, samples: readonly Sample[]): RollAction | null => {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last) return null;
  return {
    type: "roll",
    x,
    dx: last.x - first.x,
    dy: last.y - first.y,
    curve: curvatureOf(samples),
    speed: speedOf(samples),
  };
};
