import { maskTiles, openMask, subsetsSumming, sumOf } from "./tiles";
import { TILE_COUNT } from "./types";

const STATES = 1 << TILE_COUNT;

/** Chance of each two-dice sum, index 2 to 12 (36 ways in all). */
export const ROLL_CHANCE: readonly number[] = Array.from({ length: 13 }, (_, sum) =>
  sum < 2 ? 0 : (6 - Math.abs(sum - 7)) / 36,
);

const ROLLS = Array.from({ length: 11 }, (_, i) => i + 2);

/** The open-tile mask left after shutting `tiles` from `mask`. */
const without = (mask: number, tiles: readonly number[]): number => mask & ~openMask(tiles);

let expected: Float64Array | null = null;

/**
 * Expected final score (sum of open tiles) for a lone seat that plays the best set every roll, for
 * each of the 4096 open-tile states. Built once, on first use, and kept for every match.
 */
export const expectedScores = (): Float64Array => {
  if (expected) return expected;
  const table = new Float64Array(STATES);
  for (let mask = 1; mask < STATES; mask += 1) {
    const open = maskTiles(mask);
    let total = 0;
    for (const roll of ROLLS) {
      const sets = subsetsSumming(open, roll);
      let value = sumOf(open);
      for (const set of sets) value = Math.min(value, table[without(mask, set)] as number);
      total += (ROLL_CHANCE[roll] as number) * value;
    }
    table[mask] = total;
  }
  expected = table;
  return table;
};

const beatTables = new Map<number, Float64Array>();

/**
 * For one target score: the chance, for each open-tile state, of finishing strictly below the
 * target under best play (a rail that is already below it counts as certain). Built lazily per
 * target and kept.
 */
export const beatChances = (target: number): Float64Array => {
  const cached = beatTables.get(target);
  if (cached) return cached;
  const table = new Float64Array(STATES);
  for (let mask = 0; mask < STATES; mask += 1) {
    const open = maskTiles(mask);
    if (sumOf(open) < target) {
      table[mask] = 1;
      continue;
    }
    let total = 0;
    for (const roll of ROLLS) {
      let best = 0;
      for (const set of subsetsSumming(open, roll)) {
        best = Math.max(best, table[without(mask, set)] as number);
      }
      total += (ROLL_CHANCE[roll] as number) * best;
    }
    table[mask] = total;
  }
  beatTables.set(target, table);
  return table;
};

/** The mask after shutting `tiles` from the open tiles; exported for the bot and tests. */
export const maskAfter = (open: readonly number[], tiles: readonly number[]): number =>
  without(openMask(open), tiles);
