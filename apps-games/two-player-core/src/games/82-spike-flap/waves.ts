import type { Rng } from "@web-games/kit";
import type { Wave, WaveSide } from "./types";

/** Sky of one seat in pt: the seat's whole half. */
export const SKY_WIDTH = 360;
export const SKY_HEIGHT = 320;
/** The bird sits at a fixed x, 35% of the width. */
export const BIRD_X = SKY_WIDTH * 0.35;
export const BIRD_RADIUS = 14;
/** Depth of the permanent spike strips on the ceiling and the floor. */
export const BASE_SPIKE = 26;
export const WAVE_MIN_DEPTH = 70;
export const WAVE_MAX_DEPTH = 130;
/** Most the two strips may eat together: 60% of the sky, so the safe band stays at least 40%. */
export const MAX_COMBINED_DEPTH = SKY_HEIGHT * 0.6;

export const TICKS_PER_SECOND = 60;
export const TELEGRAPH_TICKS = 36;
export const EXTENDED_TICKS = 60;
export const RETRACT_TICKS = 18;
export const WAVE_TICKS = TELEGRAPH_TICKS + EXTENDED_TICKS + RETRACT_TICKS;
export const FIRST_WAVE_TICKS = 2 * TICKS_PER_SECOND;
/** The gap between wave starts shrinks from 1.8 s to 1.0 s over 40 s. */
export const GAP_START_TICKS = 108;
export const GAP_END_TICKS = 60;
export const GAP_SHRINK_TICKS = 40 * TICKS_PER_SECOND;
/** From 25 s on the gap is at most 1.0 s, so an extended wave is always up on one side. */
export const OVERLAP_FROM_TICKS = 25 * TICKS_PER_SECOND;
/** A round with both birds still alive after 60 s is a draw. */
export const ROUND_CAP_TICKS = 60 * TICKS_PER_SECOND;

/** Steps between the start of a wave at `start` and the next one. */
export const gapAfter = (start: number): number => {
  const shrunk = Math.round(
    GAP_START_TICKS - (GAP_START_TICKS - GAP_END_TICKS) * Math.min(1, start / GAP_SHRINK_TICKS),
  );
  return start >= OVERLAP_FROM_TICKS ? Math.min(shrunk, GAP_END_TICKS) : shrunk;
};

/** Whether the "out" windows of two waves overlap in time. */
const overlaps = (a: Wave, b: Wave): boolean =>
  a.start + TELEGRAPH_TICKS < b.start + WAVE_TICKS &&
  b.start + TELEGRAPH_TICKS < a.start + WAVE_TICKS;

/**
 * The whole seeded wave list for a round, drawn once so both seats (and a replay) get the same one.
 * Two waves on opposite strips that are out at the same time never add up to more than 60% of the
 * sky: a new wave gets the depth the earlier one leaves (at least 70), or goes to the same strip
 * when the earlier one is deeper than 110.
 */
export const planWaves = (rng: Rng): Wave[] => {
  const waves: Wave[] = [];
  for (let start = FIRST_WAVE_TICKS; start <= ROUND_CAP_TICKS; start += gapAfter(start)) {
    let side: WaveSide = rng.chance(0.5) ? "top" : "bottom";
    const draft: Wave = { id: waves.length, side, depth: 0, start };
    const rivals = (s: WaveSide): number =>
      waves
        .filter((w) => w.side !== s && overlaps(w, draft))
        .reduce((m, w) => Math.max(m, w.depth), 0);
    const limit = MAX_COMBINED_DEPTH - WAVE_MIN_DEPTH;
    if (rivals(side) > limit) side = side === "top" ? "bottom" : "top";
    const room = MAX_COMBINED_DEPTH - rivals(side);
    const depth = rng.range(
      WAVE_MIN_DEPTH,
      Math.max(WAVE_MIN_DEPTH, Math.min(WAVE_MAX_DEPTH, Math.floor(room))),
    );
    waves.push({ ...draft, side, depth });
  }
  return waves;
};

/** Depth of one wave's strip at a step: base while it telegraphs, full while extended, then a linear retract. */
export const waveDepth = (wave: Wave, tick: number): number => {
  const age = tick - wave.start;
  if (age < TELEGRAPH_TICKS || age >= WAVE_TICKS) return BASE_SPIKE;
  const extendedFor = age - TELEGRAPH_TICKS - EXTENDED_TICKS;
  if (extendedFor < 0) return wave.depth;
  return wave.depth - ((wave.depth - BASE_SPIKE) * extendedFor) / RETRACT_TICKS;
};

/** Depth of the spike strip on one side at a step: the deepest wave on it, never less than the base strip. */
export const spikeDepth = (waves: readonly Wave[], side: WaveSide, tick: number): number => {
  let depth = BASE_SPIKE;
  for (const wave of waves) {
    if (wave.side === side) depth = Math.max(depth, waveDepth(wave, tick));
  }
  return depth;
};

/** Waves still running at `tick` plus the next three that have not started. */
export const upcomingWaves = (waves: readonly Wave[], tick: number): Wave[] => {
  const running = waves.filter((w) => w.start <= tick && tick < w.start + WAVE_TICKS);
  const next = waves.filter((w) => w.start > tick).slice(0, 3);
  return [...running, ...next];
};
