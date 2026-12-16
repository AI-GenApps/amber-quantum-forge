import type { Rng } from "@web-games/kit";
import type { BeatNote, Lane } from "./types";

export const TICKS_PER_SECOND = 60;
export const BPM = 108;
export const BEATS = 64;
/** Steps per beat (33.3 at 108 BPM); note times are rounded to whole steps. */
export const BEAT_TICKS = (TICKS_PER_SECOND * 60) / BPM;
/** Lead-in before the first beat: 3 s. */
export const LEAD_IN_TICKS = 3 * TICKS_PER_SECOND;
/** A note shows at the far edge this many steps before it must be tapped: 1.6 s. */
export const SCROLL_TICKS = 96;
/** The song ends this long after the last note: 1.0 s. */
export const TAIL_TICKS = TICKS_PER_SECOND;
/** No lane gets more than this many notes on consecutive beats. */
export const MAX_RUN = 4;

/** Odds per beat: left 35%, right 35%, both 10%, none 20%. */
const LEFT = 0.35;
const RIGHT = 0.7;
const BOTH = 0.8;

const lanesOf = (roll: number): readonly Lane[] => {
  if (roll < LEFT) return [0];
  if (roll < RIGHT) return [1];
  if (roll < BOTH) return [0, 1];
  return [];
};

/** The chart for one round: the same list for both seats, drawn from the round seed. */
export const planChart = (rng: Rng): readonly BeatNote[] => {
  const notes: BeatNote[] = [];
  const run = [0, 0];
  for (let beat = 0; beat < BEATS; beat += 1) {
    const at = LEAD_IN_TICKS + Math.round(beat * BEAT_TICKS);
    const wanted = lanesOf(rng.next());
    for (const lane of [0, 1] as const) {
      const here = wanted.includes(lane) && (run[lane] ?? 0) < MAX_RUN;
      run[lane] = here ? (run[lane] ?? 0) + 1 : 0;
      if (here) notes.push({ id: notes.length, lane, at });
    }
  }
  return notes;
};

/** The step the song is over: 1.0 s after the last note. */
export const songEnd = (chart: readonly BeatNote[]): number =>
  (chart.at(-1)?.at ?? LEAD_IN_TICKS) + TAIL_TICKS;
