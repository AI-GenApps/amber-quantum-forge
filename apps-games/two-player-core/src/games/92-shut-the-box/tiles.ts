import { ALL_TILES } from "./types";

export const sumOf = (tiles: readonly number[]): number => tiles.reduce((a, b) => a + b, 0);

/**
 * Every set of open tiles (ascending, one or more) that adds up to `target`, in a stable order:
 * the set with the smallest first tile first.
 */
export const subsetsSumming = (open: readonly number[], target: number): number[][] => {
  const found: number[][] = [];
  const walk = (from: number, left: number, chosen: number[]): void => {
    if (left === 0) {
      found.push(chosen.slice());
      return;
    }
    for (let i = from; i < open.length; i += 1) {
      const tile = open[i] as number;
      if (tile > left) break;
      chosen.push(tile);
      walk(i + 1, left - tile, chosen);
      chosen.pop();
    }
  };
  walk(0, target, []);
  return found;
};

export const canMake = (open: readonly number[], target: number): boolean =>
  subsetsSumming(open, target).length > 0;

/** True when `tiles` is a non-empty set of distinct open tiles that adds up to `target`. */
export const isValidShut = (
  open: readonly number[],
  tiles: readonly number[],
  target: number,
): boolean => {
  if (tiles.length === 0 || new Set(tiles).size !== tiles.length) return false;
  if (!tiles.every((tile) => Number.isInteger(tile) && open.includes(tile))) return false;
  return sumOf(tiles) === target;
};

export const withoutTiles = (open: readonly number[], tiles: readonly number[]): number[] =>
  open.filter((tile) => !tiles.includes(tile));

export const openMask = (open: readonly number[]): number =>
  open.reduce((mask, tile) => mask | (1 << (tile - 1)), 0);

export const maskTiles = (mask: number): number[] => ALL_TILES.filter((t) => mask & (1 << (t - 1)));
