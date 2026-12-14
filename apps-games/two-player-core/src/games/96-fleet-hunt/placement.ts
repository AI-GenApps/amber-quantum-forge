import type { Rng } from "@web-games/kit";
import { randomFleet, shipCells } from "./ships";
import { GRID, type Ship } from "./types";

/** Fleets the hard bot compares before it picks one. */
export const PLACEMENT_CANDIDATES = 24;

const onEdge = (cell: number): boolean => {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  return row === 0 || col === 0 || row === GRID - 1 || col === GRID - 1;
};

const inCentre = (cell: number): boolean => {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  return row >= 2 && row <= GRID - 3 && col >= 2 && col <= GRID - 3;
};

/** Pairs of ships that share a side (side by side or end to end). */
export const touchingPairs = (ships: readonly Ship[]): number => {
  let pairs = 0;
  const cells = ships.map((ship) => new Set(shipCells(ship)));
  for (let a = 0; a < ships.length; a += 1) {
    for (let b = a + 1; b < ships.length; b += 1) {
      const touching = shipCells(ships[a] as Ship).some((cell) =>
        [cell - GRID, cell + GRID, cell - 1, cell + 1].some(
          (near) =>
            (cells[b] as Set<number>).has(near) &&
            (Math.abs(near - cell) !== 1 || Math.floor(near / GRID) === Math.floor(cell / GRID)),
        ),
      );
      if (touching) pairs += 1;
    }
  }
  return pairs;
};

/** Higher is better: ships kept apart, a mix of ships on the rim and ships in the middle. */
export const placementScore = (ships: readonly Ship[]): number => {
  const rim = ships.filter((ship) => shipCells(ship).some(onEdge)).length;
  const middle = ships.filter((ship) => shipCells(ship).some(inCentre)).length;
  return -3 * touchingPairs(ships) + Math.min(rim, 2) + Math.min(middle, 2);
};

/** The hard bot's fleet: the best of several random valid fleets, ties broken by its own generator. */
export const chooseFleet = (rng: Rng): Ship[] => {
  const options = Array.from({ length: PLACEMENT_CANDIDATES }, () => randomFleet(rng));
  const scores = options.map(placementScore);
  const best = Math.max(...scores);
  return rng.pick(options.filter((_, i) => scores[i] === best));
};
