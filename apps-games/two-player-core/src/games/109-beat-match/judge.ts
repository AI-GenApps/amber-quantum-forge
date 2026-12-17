import { msToTicks } from "../../kits/reaction";
import type { BeatNote, Judgement, Lane } from "./types";

/** Windows in steps from the tap-to-note time difference: 70 ms, 140 ms, 300 ms. */
export const PERFECT_TICKS = msToTicks(70);
export const GOOD_TICKS = msToTicks(140);
export const NEAR_TICKS = msToTicks(300);
/** A wrong tap kills its pad for 0.15 s. */
export const LOCK_TICKS = msToTicks(150);

export const POINTS: Readonly<Record<Judgement, number>> = {
  perfect: 2,
  good: 1,
  early: -1,
  late: 0,
  miss: -1,
  wrong: -1,
};

/** Points never go below 0. */
export const addPoints = (points: number, judgement: Judgement): number =>
  Math.max(0, points + POINTS[judgement]);

/** Judges a tap on a note: `dt` is the tap step minus the note step (negative is early). */
export const judgeTap = (dt: number): Judgement => {
  const gap = Math.abs(dt);
  if (gap <= PERFECT_TICKS) return "perfect";
  if (gap <= GOOD_TICKS) return "good";
  return dt < 0 ? "early" : "late";
};

/**
 * The note a tap on `lane` at step `tick` lands on: the closest one within 300 ms that is still to
 * come, or that was already counted as a miss (then the tap is "late"). Null is a wrong tap.
 */
export const targetNote = (
  chart: readonly BeatNote[],
  judged: readonly (Judgement | null)[],
  lane: Lane,
  tick: number,
): BeatNote | null => {
  let best: BeatNote | null = null;
  let bestGap = Number.POSITIVE_INFINITY;
  for (const note of chart) {
    if (note.lane !== lane) continue;
    const dt = tick - note.at;
    const state = judged[note.id] ?? null;
    if (Math.abs(dt) > NEAR_TICKS || (state !== null && !(state === "miss" && dt > 0))) continue;
    // Closer wins; on a tie the note still to come beats the one already missed.
    const gap = Math.abs(dt) + (state === null ? 0 : 0.5);
    if (gap < bestGap) {
      best = note;
      bestGap = gap;
    }
  }
  return best;
};
