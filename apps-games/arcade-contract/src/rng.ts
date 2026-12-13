/**
 * A pure, serialisable mulberry32 generator. The state is one integer, so game states that hold it
 * stay plain JSON and `applyMove` never needs a mutable generator.
 */
export type RngState = number;

export interface RngDraw<T> {
  readonly value: T;
  readonly state: RngState;
}

/** Starts a generator from a seed. */
export const rngFrom = (seed: number): RngState => seed >>> 0;

/** The next float in [0, 1) and the advanced state. */
export const rngNext = (state: RngState): RngDraw<number> => {
  const advanced = (state + 0x6d2b79f5) >>> 0;
  let t = advanced;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: advanced };
};

/** A uniform integer in [0, maxExclusive). Throws `RangeError` unless `maxExclusive` is a positive integer. */
export const rngInt = (state: RngState, maxExclusive: number): RngDraw<number> => {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1) {
    throw new RangeError(`maxExclusive must be a positive integer, got ${maxExclusive}`);
  }
  const draw = rngNext(state);
  return { value: Math.floor(draw.value * maxExclusive), state: draw.state };
};

/** One element of a non-empty list. */
export const rngPick = <T>(state: RngState, items: readonly T[]): RngDraw<T> => {
  if (items.length === 0) throw new RangeError("cannot pick from an empty list");
  const draw = rngInt(state, items.length);
  return { value: items[draw.value] as T, state: draw.state };
};
