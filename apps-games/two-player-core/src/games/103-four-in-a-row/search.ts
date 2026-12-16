import { balanceOf } from "./evaluate";
import { COLUMNS, CONNECT, ROWS } from "./rules";

/** Value of a win; a win found sooner scores higher (`WIN - ply`). Heuristics stay far below it. */
export const WIN = 1_000_000;
/** Columns in the order the search tries them: centre first, which prunes far more. */
export const COLUMN_ORDER: readonly number[] = [3, 2, 4, 1, 5, 0, 6];

export interface SearchLimits {
  /** Search depth in plies, root move included. */
  readonly depth: number;
  /** Positions searched before the search stops deepening (the finished depths still count). */
  readonly maxNodes: number;
}

export interface ColumnScore {
  readonly column: number;
  readonly score: number;
}

export interface SearchResult {
  /** The value of each open column for the side to move, centre first. */
  readonly scores: readonly ColumnScore[];
  /** The deepest depth that finished inside the node budget. */
  readonly depth: number;
  readonly nodes: number;
}

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
] as const;

/**
 * Iterative-deepening alpha-beta over a numeric copy of the grid (0 empty, 1 and 2 the discs),
 * `mark` being the side to move. Uses make and unmake on one grid, so a node costs no allocation.
 * It plays only drops the rules allow, so it cannot choose anything a player could not.
 */
export const searchFour = (
  start: ArrayLike<number>,
  mark: number,
  limits: SearchLimits,
): SearchResult => {
  const grid = Int8Array.from(start);
  const heights = new Int8Array(COLUMNS);
  let moves = 0;
  for (let index = 0; index < grid.length; index += 1) {
    if (grid[index] !== 0) {
      heights[index % COLUMNS] = Math.max(
        heights[index % COLUMNS] ?? 0,
        ROWS - Math.floor(index / COLUMNS),
      );
      moves += 1;
    }
  }
  let nodes = 0;
  let aborted = false;

  const place = (column: number, disc: number): number => {
    const height = heights[column] ?? 0;
    const index = (ROWS - 1 - height) * COLUMNS + column;
    grid[index] = disc;
    heights[column] = height + 1;
    moves += 1;
    return index;
  };
  const lift = (column: number, index: number): void => {
    grid[index] = 0;
    heights[column] = (heights[column] ?? 1) - 1;
    moves -= 1;
  };
  const wins = (index: number, disc: number): boolean => {
    const x = index % COLUMNS;
    const y = Math.floor(index / COLUMNS);
    for (const [dx, dy] of DIRECTIONS) {
      let run = 1;
      for (const sign of [1, -1]) {
        let cx = x + dx * sign;
        let cy = y + dy * sign;
        while (
          cx >= 0 &&
          cx < COLUMNS &&
          cy >= 0 &&
          cy < ROWS &&
          grid[cy * COLUMNS + cx] === disc
        ) {
          run += 1;
          cx += dx * sign;
          cy += dy * sign;
        }
      }
      if (run >= CONNECT) return true;
    }
    return false;
  };

  const negamax = (
    disc: number,
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
  ): number => {
    nodes += 1;
    if (nodes > limits.maxNodes) {
      aborted = true;
      return 0;
    }
    if (moves === COLUMNS * ROWS) return 0;
    if (depth === 0) {
      return balanceOf(grid, disc, 3 - disc);
    }
    let best = Number.NEGATIVE_INFINITY;
    let low = alpha;
    for (const column of COLUMN_ORDER) {
      if ((heights[column] ?? 0) >= ROWS) continue;
      const index = place(column, disc);
      const score = wins(index, disc)
        ? WIN - ply
        : -negamax(3 - disc, depth - 1, -beta, -low, ply + 1);
      lift(column, index);
      if (aborted) return 0;
      if (score > best) best = score;
      if (best > low) low = best;
      if (low >= beta) break;
    }
    return best;
  };

  const rootScores = (depth: number): ColumnScore[] | null => {
    const scores: ColumnScore[] = [];
    for (const column of COLUMN_ORDER) {
      if ((heights[column] ?? 0) >= ROWS) continue;
      const index = place(column, mark);
      const score = wins(index, mark)
        ? WIN
        : -negamax(3 - mark, depth - 1, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, 1);
      lift(column, index);
      if (aborted) return null;
      scores.push({ column, score });
    }
    return scores;
  };

  let result: ColumnScore[] = [];
  let reached = 0;
  for (let depth = 1; depth <= limits.depth; depth += 1) {
    const scores = rootScores(depth);
    if (scores === null) break;
    result = scores;
    reached = depth;
    if (scores.some((entry) => entry.score >= WIN - ROWS * COLUMNS)) break;
  }
  return { scores: result, depth: reached, nodes };
};
