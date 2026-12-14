import type { Seat } from "../../match/seats";
import { ANCHORS, CELLS, type Orient, SIZE, UNREACHABLE, type WallPlacement } from "./types";

export const cellX = (cell: number): number => cell % SIZE;
export const cellY = (cell: number): number => Math.floor(cell / SIZE);
export const cellAt = (x: number, y: number): number => y * SIZE + x;
export const onBoard = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

/** Row the pawn of `seat` must reach: seat 1 runs up to row 0, seat 2 down to the last row. */
export const goalRow = (seat: Seat): number => (seat === "p1" ? 0 : SIZE - 1);

/** Starting cell: the middle of the seat's own back row. */
export const startCell = (seat: Seat): number =>
  seat === "p1" ? cellAt(Math.floor(SIZE / 2), SIZE - 1) : cellAt(Math.floor(SIZE / 2), 0);

/** The four step directions: up, right, down, left. */
export const DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Wall occupancy by anchor (`row * 6 + col`) for each orientation. */
export interface Masks {
  readonly flat: Uint8Array;
  readonly upright: Uint8Array;
}

const cache = new WeakMap<readonly WallPlacement[], Masks>();

const buildMasks = (walls: readonly WallPlacement[]): Masks => {
  const flat = new Uint8Array(ANCHORS * ANCHORS);
  const upright = new Uint8Array(ANCHORS * ANCHORS);
  for (const wall of walls)
    (wall.orient === "flat" ? flat : upright)[wall.row * ANCHORS + wall.col] = 1;
  return { flat, upright };
};

/** Wall masks of a wall list. Cached per array, and states never change a list in place. */
export const masksOf = (walls: readonly WallPlacement[]): Masks => {
  const hit = cache.get(walls);
  if (hit) return hit;
  const made = buildMasks(walls);
  cache.set(walls, made);
  return made;
};

export const withWall = (masks: Masks, orient: Orient, row: number, col: number): Masks => {
  const flat = masks.flat.slice();
  const upright = masks.upright.slice();
  (orient === "flat" ? flat : upright)[row * ANCHORS + col] = 1;
  return { flat, upright };
};

/** True when no wall lies between cell (x, y) and the cell below it (y + 1). */
const openDown = (m: Masks, x: number, y: number): boolean =>
  !((x < ANCHORS && m.flat[y * ANCHORS + x]) || (x > 0 && m.flat[y * ANCHORS + x - 1]));

/** True when no wall lies between cell (x, y) and the cell to its right (x + 1). */
const openRight = (m: Masks, x: number, y: number): boolean =>
  !((y < ANCHORS && m.upright[y * ANCHORS + x]) || (y > 0 && m.upright[(y - 1) * ANCHORS + x]));

/** Whether a pawn standing on (x, y) may step by (dx, dy) (one of `DIRS`): on the board and no wall. */
export const canStep = (m: Masks, x: number, y: number, dx: number, dy: number): boolean => {
  if (!onBoard(x + dx, y + dy)) return false;
  if (dy === 1) return openDown(m, x, y);
  if (dy === -1) return openDown(m, x, y - 1);
  return dx === 1 ? openRight(m, x, y) : openRight(m, x - 1, y);
};

/** The cell pairs a wall closes, as cell indexes. */
export const wallEdges = (orient: Orient, row: number, col: number): [number, number][] =>
  orient === "flat"
    ? [
        [cellAt(col, row), cellAt(col, row + 1)],
        [cellAt(col + 1, row), cellAt(col + 1, row + 1)],
      ]
    : [
        [cellAt(col, row), cellAt(col + 1, row)],
        [cellAt(col, row + 1), cellAt(col + 1, row + 1)],
      ];

export const edgeKey = (a: number, b: number): number => (a < b ? a * CELLS + b : b * CELLS + a);

/** Breadth-first search to the goal row. Returns the distance, or UNREACHABLE. */
export const routeLength = (m: Masks, from: number, goal: number): number => {
  const dist = new Int8Array(CELLS).fill(-1);
  const queue = new Uint8Array(CELLS);
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  dist[from] = 0;
  while (head < tail) {
    const cell = queue[head++] as number;
    const x = cellX(cell);
    const y = cellY(cell);
    const d = dist[cell] as number;
    if (y === goal) return d;
    for (const [dx, dy] of DIRS) {
      if (!canStep(m, x, y, dx, dy)) continue;
      const next = cellAt(x + dx, y + dy);
      if (dist[next] !== -1) continue;
      dist[next] = d + 1;
      queue[tail++] = next;
    }
  }
  return UNREACHABLE;
};

/** A shortest path from `from` to the goal row, cell by cell (including both ends), or null. */
export const routePath = (m: Masks, from: number, goal: number): number[] | null => {
  const parent = new Int16Array(CELLS).fill(-2);
  const queue = new Uint8Array(CELLS);
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  parent[from] = -1;
  while (head < tail) {
    const cell = queue[head++] as number;
    const x = cellX(cell);
    const y = cellY(cell);
    if (y === goal) {
      const path: number[] = [];
      for (let at = cell; at !== -1; at = parent[at] as number) path.push(at);
      return path.reverse();
    }
    for (const [dx, dy] of DIRS) {
      if (!canStep(m, x, y, dx, dy)) continue;
      const next = cellAt(x + dx, y + dy);
      if (parent[next] !== -2) continue;
      parent[next] = cell;
      queue[tail++] = next;
    }
  }
  return null;
};
