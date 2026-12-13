/**
 * The honeycomb: a hexagonal board of radius 2 in axial coordinates (q, r), flat-topped, so the six
 * neighbours of a cell are N, NE, SE, S, SW and NW. Cells are numbered 0..18 row by row (r from -2
 * to 2, q from left to right); a state keeps its tiles in that order.
 */
export const BOARD_RADIUS = 2;

export interface Axial {
  readonly q: number;
  readonly r: number;
}

/** A slide direction, clockwise from the upper right: 0 NE, 1 SE, 2 S, 3 SW, 4 NW, 5 N. */
export type Direction = 0 | 1 | 2 | 3 | 4 | 5;

export const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3, 4, 5];
export const DIRECTION_NAMES = ["NE", "SE", "S", "SW", "NW", "N"] as const;

/** Axial step of each direction, indexed by {@link Direction}. */
export const DIRECTION_VECTORS: readonly Axial[] = [
  { q: 1, r: -1 },
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
];

export const isDirection = (value: unknown): value is Direction =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5;

const build = (): Axial[] => {
  const cells: Axial[] = [];
  for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r += 1) {
    const first = Math.max(-BOARD_RADIUS, -BOARD_RADIUS - r);
    const last = Math.min(BOARD_RADIUS, BOARD_RADIUS - r);
    for (let q = first; q <= last; q += 1) cells.push({ q, r });
  }
  return cells;
};

/** The 19 cells in index order. */
export const CELLS: readonly Axial[] = build();
export const CELL_COUNT = CELLS.length;

const indexByKey = new Map(CELLS.map((cell, index) => [`${cell.q},${cell.r}`, index]));

/** Index of the cell at (q, r), or -1 when that is off the board. */
export const cellIndex = (q: number, r: number): number => indexByKey.get(`${q},${r}`) ?? -1;

/** The neighbour of a cell in a direction, or -1 at the edge of the board. */
export const neighbor = (index: number, direction: Direction): number => {
  const cell = CELLS[index];
  const step = DIRECTION_VECTORS[direction];
  if (cell === undefined || step === undefined) return -1;
  return cellIndex(cell.q + step.q, cell.r + step.r);
};

/**
 * The lines of cells a slide in `direction` runs along, each from the front (the edge tiles slide
 * towards) to the back. There are five lines per direction, of 3, 4, 5, 4 and 3 cells.
 */
const buildLines = (direction: Direction): readonly (readonly number[])[] => {
  const back = ((direction + 3) % 6) as Direction;
  const lines: number[][] = [];
  for (let front = 0; front < CELL_COUNT; front += 1) {
    if (neighbor(front, direction) !== -1) continue;
    const line = [front];
    for (let next = neighbor(front, back); next !== -1; next = neighbor(next, back)) {
      line.push(next);
    }
    lines.push(line);
  }
  return lines;
};

export const LINES: readonly (readonly (readonly number[])[])[] = DIRECTIONS.map(buildLines);

/** The cell a cell lands on when the whole board turns `steps` sixty-degree steps clockwise. */
export const rotateCell = (index: number, steps: number): number => {
  const cell = CELLS[index];
  if (cell === undefined) return -1;
  let { q, r } = cell;
  for (let i = 0; i < ((steps % 6) + 6) % 6; i += 1) [q, r] = [-r, q + r] as [number, number];
  return cellIndex(q, r);
};

/** Centre of a cell for a flat-topped hexagon of circumradius 1 (x right, y down). */
export const cellCenter = (index: number): { x: number; y: number } => {
  const cell = CELLS[index] ?? { q: 0, r: 0 };
  return { x: 1.5 * cell.q, y: Math.sqrt(3) * (cell.r + cell.q / 2) };
};
