import { rngInt, rngPick } from "@web-games/arcade-contract";
import { EMPTY } from "./types";

export interface SpawnResult {
  readonly cells: number[];
  readonly rng: number;
  /** The cell and tier of the new tile, or null when the board had no free cell. */
  readonly spawned: { readonly cell: number; readonly tier: number } | null;
}

/** Puts one tile of a seeded tier on a seeded free cell. Draws nothing when no cell is free. */
export const spawnTile = (
  cells: readonly number[],
  rng: number,
  tiers: readonly number[],
): SpawnResult => {
  const free: number[] = [];
  cells.forEach((cell, index) => {
    if (cell === EMPTY) free.push(index);
  });
  const next = cells.slice();
  if (free.length === 0 || tiers.length === 0) return { cells: next, rng, spawned: null };
  const where = rngInt(rng, free.length);
  const what = rngPick(where.state, tiers);
  const cell = free[where.value] as number;
  next[cell] = what.value;
  return { cells: next, rng: what.state, spawned: { cell, tier: what.value } };
};
