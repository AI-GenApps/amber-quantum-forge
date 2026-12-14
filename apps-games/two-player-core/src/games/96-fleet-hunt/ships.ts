import type { Rng } from "@web-games/kit";
import { FLEET_LENGTHS, GRID, type Ship } from "./types";

/** The cell indexes a ship covers. */
export const shipCells = (ship: Ship): number[] =>
  Array.from({ length: ship.length }, (_, i) =>
    ship.horizontal ? ship.row * GRID + ship.col + i : (ship.row + i) * GRID + ship.col,
  );

export const rowOf = (cell: number): number => Math.floor(cell / GRID);
export const colOf = (cell: number): number => cell % GRID;

const isWhole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

const shapeOk = (ship: unknown): ship is Ship => {
  if (typeof ship !== "object" || ship === null) return false;
  const s = ship as Record<string, unknown>;
  if (!isWhole(s.row) || !isWhole(s.col) || !isWhole(s.length)) return false;
  if (typeof s.horizontal !== "boolean") return false;
  const endRow = s.horizontal ? s.row : s.row + s.length - 1;
  const endCol = s.horizontal ? s.col + s.length - 1 : s.col;
  return s.row >= 0 && s.col >= 0 && endRow < GRID && endCol < GRID;
};

/** Why a fleet is not valid, or null when it is: four ships of the right lengths, on the grid, not overlapping. */
export const fleetError = (ships: unknown): string | null => {
  if (!Array.isArray(ships) || ships.length !== FLEET_LENGTHS.length) {
    return `a fleet is exactly ${FLEET_LENGTHS.length} ships`;
  }
  if (!ships.every(shapeOk))
    return "every ship needs a whole row, column and length, fully on the grid";
  const lengths = ships.map((ship: Ship) => ship.length).sort((a, b) => b - a);
  if (lengths.some((length, i) => length !== FLEET_LENGTHS[i])) {
    return `the ship lengths must be ${FLEET_LENGTHS.join(", ")}`;
  }
  const seen = new Set<number>();
  for (const ship of ships as Ship[]) {
    for (const cell of shipCells(ship)) {
      if (seen.has(cell)) return "ships may not overlap";
      seen.add(cell);
    }
  }
  return null;
};

export const isValidFleet = (ships: unknown): ships is readonly Ship[] =>
  fleetError(ships) === null;

/** A copy that holds only the four ship fields, so nothing a caller attaches is kept. */
export const cleanFleet = (ships: readonly Ship[]): Ship[] =>
  ships.map(({ row, col, length, horizontal }) => ({ row, col, length, horizontal }));

const MAX_TRIES = 2_000;

/** A random valid fleet from the caller's seeded generator (ships may touch, never overlap). */
export const randomFleet = (rng: Rng): Ship[] => {
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    const taken = new Set<number>();
    const ships: Ship[] = [];
    for (const length of FLEET_LENGTHS) {
      const horizontal = rng.chance(0.5);
      const ship: Ship = {
        row: rng.int(horizontal ? GRID : GRID - length + 1),
        col: rng.int(horizontal ? GRID - length + 1 : GRID),
        length,
        horizontal,
      };
      const cells = shipCells(ship);
      if (cells.some((cell) => taken.has(cell))) break;
      for (const cell of cells) taken.add(cell);
      ships.push(ship);
    }
    if (ships.length === FLEET_LENGTHS.length) return ships;
  }
  throw new Error(`randomFleet: no valid fleet found in ${MAX_TRIES} tries`);
};

/** Ships of `fleet` whose every cell has been fired at. */
export const sunkShips = (fleet: readonly Ship[], fired: ReadonlySet<number>): Ship[] =>
  fleet.filter((ship) => shipCells(ship).every((cell) => fired.has(cell)));
