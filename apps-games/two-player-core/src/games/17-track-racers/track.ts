import { BENDS, TRACK_LENGTH, WARNING_DISTANCE } from "./constants";

/** Where a car is relative to the bends of its lap. */
export interface Ahead {
  /** Index of the bend in a lap: 0 for bend A, 1 for bend B. */
  readonly bend: 0 | 1;
  /** True while the car is inside that bend. */
  readonly inside: boolean;
  /** Units to the start of the bend when approaching, to its end when inside. */
  readonly distance: number;
  /** A number that grows with every bend the car meets: lap * 2 + bend. */
  readonly bendId: number;
}

/** Position within the lap, 0 to TRACK_LENGTH. */
export const lapPosition = (s: number): number => s - Math.floor(s / TRACK_LENGTH) * TRACK_LENGTH;

export const lapsDone = (s: number): number => Math.floor(s / TRACK_LENGTH);

export const insideBend = (s: number): boolean => {
  const p = lapPosition(s);
  return BENDS.some((bend) => p >= bend.start && p < bend.end);
};

/** The bend the car is in, or the next one it meets. */
export const aheadOf = (s: number): Ahead => {
  const p = lapPosition(s);
  const lap = lapsDone(s);
  const [a, b] = BENDS;
  if (p < a.start) return { bend: 0, inside: false, distance: a.start - p, bendId: lap * 2 };
  if (p < a.end) return { bend: 0, inside: true, distance: a.end - p, bendId: lap * 2 };
  if (p < b.start) return { bend: 1, inside: false, distance: b.start - p, bendId: lap * 2 + 1 };
  return { bend: 1, inside: true, distance: b.end - p, bendId: lap * 2 + 1 };
};

/** The flames show above the safe speed inside a bend or within the warning distance before one. */
export const flamesAt = (s: number, speed: number, safeSpeed: number): boolean => {
  if (speed <= safeSpeed) return false;
  const ahead = aheadOf(s);
  return ahead.inside || ahead.distance <= WARNING_DISTANCE;
};
