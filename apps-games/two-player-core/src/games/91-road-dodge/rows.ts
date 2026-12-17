import type { Rng } from "@web-games/kit";
import type { Row } from "./types";

export const LANES = 3;
export const START_LANE = 1;
/** A lane change takes 0.12 s. */
export const CHANGE_TICKS = 7;
/** The first row arrives after 2 s. */
export const FIRST_ROW = 120;
/** A round is drawn after 60 s. */
export const ROUND_CAP = 3600;
/** Gap between rows: 1.0 s at first, 0.55 s at the tightest (never below change time plus 0.3 s). */
export const START_GAP = 60;
export const MIN_GAP = 33;
/** Steps ahead of the car that a view shows rows (1.5 s). */
export const HORIZON = 90;

export const START_SPEED = 260;
export const MAX_SPEED = 520;

/** The scroll speed in pt per second: +8% every 10 s, capped. */
export const speedAt = (tick: number): number =>
  Math.min(MAX_SPEED, START_SPEED * 1.08 ** Math.floor(tick / 600));

export const gapAt = (at: number): number => Math.max(MIN_GAP, START_GAP - Math.floor(at / 120));

export const bit = (lane: number): number => 1 << lane;

/** The free lanes of a row mask, left to right. */
export const freeLanes = (mask: number): number[] =>
  [0, 1, 2].filter((lane) => (mask & bit(lane)) === 0);

/** True when every free lane before can reach a free lane of `mask` with one lane change at most. */
const passable = (before: readonly number[], mask: number): boolean => {
  const free = freeLanes(mask);
  return before.every((from) => free.some((to) => Math.abs(to - from) <= 1));
};

const MASK_TRIES = 12;

const pickMask = (rng: Rng, before: readonly number[]): number => {
  for (let i = 0; i < MASK_TRIES; i += 1) {
    const mask = 1 + rng.int(6); // 1 to 6: one or two lanes blocked, never all three
    if (passable(before, mask)) return mask;
  }
  return bit(rng.int(LANES)); // one blocked lane always leaves a lane within one change
};

/** The rows of a whole round, drawn up front so a replay and a bot see the same road. */
export const generateRows = (rng: Rng): Row[] => {
  const rows: Row[] = [];
  let before: readonly number[] = [START_LANE];
  for (let at = FIRST_ROW; at <= ROUND_CAP + MIN_GAP; at += gapAt(at)) {
    const mask = pickMask(rng, before);
    rows.push({ id: rows.length, at, mask });
    before = freeLanes(mask);
  }
  return rows;
};
