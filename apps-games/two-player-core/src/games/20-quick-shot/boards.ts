import {
  BIG_POINTS,
  BIG_RADIUS,
  DRIFT,
  ROWS,
  SMALL_POINTS,
  SMALL_RADIUS,
  WIDTH,
} from "./constants";
import type { Board } from "./types";

/** A number in [0, 1) that depends only on the plan and two indexes. */
export const unit = (plan: number, a: number, b = 0): number => {
  let h = Math.imul(plan ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(a + 1, 0xc2b2ae35);
  h ^= Math.imul(b + 7, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

export const radiusOf = (board: Board): number => (board.small ? SMALL_RADIUS : BIG_RADIUS);
export const pointsOf = (board: Board): number => (board.small ? SMALL_POINTS : BIG_POINTS);
export const heightOf = (board: Board): number => ROWS[board.row] ?? 0;

/** Board number `k` of the round's list is small when it is the seeded one of its group of four. */
export const isSmall = (plan: number, k: number): boolean =>
  k % 4 === Math.floor(unit(plan, 2, Math.floor(k / 4)) * 4);

/** The four boards both seats start with: one small, one per row, seeded places and directions. */
export const initialBoards = (plan: number): readonly Board[] => {
  const rows = [0, 1, 2, 3].sort((a, b) => unit(plan, 10, a) - unit(plan, 10, b));
  return rows.map((row, k) => {
    const small = isSmall(plan, k);
    const radius = small ? SMALL_RADIUS : BIG_RADIUS;
    return {
      id: k,
      row,
      x: radius + unit(plan, 20, k) * (WIDTH - 2 * radius),
      dir: unit(plan, 30, k) < 0.5 ? 1 : -1,
      small,
    };
  });
};

/** Board number `k`, appearing at a seeded one of `freeRows` and a seeded edge. */
export const spawnBoard = (plan: number, k: number, freeRows: readonly number[]): Board => {
  const small = isSmall(plan, k);
  const radius = small ? SMALL_RADIUS : BIG_RADIUS;
  const fromLeft = unit(plan, 50, k) < 0.5;
  return {
    id: k,
    row: freeRows[Math.floor(unit(plan, 40, k) * freeRows.length)] ?? 0,
    x: fromLeft ? radius : WIDTH - radius,
    dir: fromLeft ? 1 : -1,
    small,
  };
};

/** One step of drift: sideways at 30 points a second, turning at the edges. */
export const drift = (board: Board): Board => {
  const radius = radiusOf(board);
  const x = board.x + board.dir * DRIFT;
  if (x <= radius) return { ...board, x: radius, dir: 1 };
  if (x >= WIDTH - radius) return { ...board, x: WIDTH - radius, dir: -1 };
  return { ...board, x };
};

/** Where a board will be after `steps` more steps of drift. */
export const boardAfter = (board: Board, steps: number): Board => {
  let next = board;
  for (let i = 0; i < steps; i += 1) next = drift(next);
  return next;
};
