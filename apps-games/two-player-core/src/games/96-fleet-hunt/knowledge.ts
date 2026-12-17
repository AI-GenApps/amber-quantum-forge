import { shipCells } from "./ships";
import { CELLS, FLEET_LENGTHS, type FleetHuntView, GRID } from "./types";

/** What a seat can work out about the rival's grid from its own view alone. */
export interface Knowledge {
  /** Cells already fired at. */
  readonly fired: ReadonlySet<number>;
  readonly misses: ReadonlySet<number>;
  /** Hit cells that belong to no sunk ship: a ship is still afloat under each of them. */
  readonly loose: readonly number[];
  /** Cells of sunk rival ships (revealed outlines): no other ship lies there. */
  readonly sunkCells: ReadonlySet<number>;
  /** Lengths of the rival ships still afloat. */
  readonly afloat: readonly number[];
  /** Cells not fired at yet, in index order. */
  readonly open: readonly number[];
}

export const knowledgeOf = (view: FleetHuntView): Knowledge => {
  const fired = new Set(view.shots.map((shot) => shot.cell));
  const misses = new Set(view.shots.filter((s) => s.result === "miss").map((s) => s.cell));
  const sunkCells = new Set(view.sunk.flatMap(shipCells));
  const loose = view.shots
    .filter((s) => s.result !== "miss" && !sunkCells.has(s.cell))
    .map((s) => s.cell);
  const afloat = [...FLEET_LENGTHS];
  for (const ship of view.sunk) {
    const at = afloat.indexOf(ship.length);
    if (at >= 0) afloat.splice(at, 1);
  }
  const open = Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => !fired.has(cell));
  return { fired, misses, loose, sunkCells, afloat, open };
};

/** Orthogonal neighbours of a cell that are on the grid. */
export const neighbours = (cell: number): number[] => {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  const out: number[] = [];
  if (row > 0) out.push(cell - GRID);
  if (col < GRID - 1) out.push(cell + 1);
  if (row < GRID - 1) out.push(cell + GRID);
  if (col > 0) out.push(cell - 1);
  return out;
};

/**
 * Every place a ship of `length` could lie given what is known: no miss under it and no sunk ship under
 * it. Placements through loose hits are flagged with how many they cover.
 */
export const fittingPlacements = (
  k: Knowledge,
  length: number,
): { cells: number[]; covered: number }[] => {
  const loose = new Set(k.loose);
  const found: { cells: number[]; covered: number }[] = [];
  for (const horizontal of [true, false]) {
    for (let row = 0; row < (horizontal ? GRID : GRID - length + 1); row += 1) {
      for (let col = 0; col < (horizontal ? GRID - length + 1 : GRID); col += 1) {
        const cells = shipCells({ row, col, length, horizontal });
        if (cells.some((cell) => k.misses.has(cell) || k.sunkCells.has(cell))) continue;
        found.push({ cells, covered: cells.filter((cell) => loose.has(cell)).length });
      }
    }
  }
  return found;
};
