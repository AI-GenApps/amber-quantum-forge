import {
  BOARD_SIZE,
  CATALYST,
  CATALYST_CAP_BONUS,
  CELL_COUNT,
  DIRECTION_COUNT,
  DOWN,
  ELEMENT_COUNT,
  ELEMENTS,
  EMPTY,
  LEFT,
  RIGHT,
  UP,
} from "./elements";

export interface Travel {
  readonly from: number;
  readonly to: number;
}

export interface Merge {
  /** Cell index where the merged tile lands. */
  readonly at: number;
  /** Tier of the tile that was forged. */
  readonly tier: number;
  /** True when a catalyst caused the merge. */
  readonly catalyst: boolean;
  readonly points: number;
}

export interface Slide {
  readonly board: readonly number[];
  readonly travel: readonly Travel[];
  readonly merges: readonly Merge[];
  readonly gained: number;
  /** False when nothing moved: such a swipe is illegal. */
  readonly changed: boolean;
}

/** For each direction, the four lines of cell indices, each starting at the edge tiles slide to. */
export const LINES: readonly (readonly (readonly number[])[])[] = [UP, RIGHT, DOWN, LEFT].map(
  (direction) =>
    Array.from({ length: BOARD_SIZE }, (_, lane) =>
      Array.from({ length: BOARD_SIZE }, (_, depth) => {
        if (direction === LEFT) return lane * BOARD_SIZE + depth;
        if (direction === RIGHT) return lane * BOARD_SIZE + (BOARD_SIZE - 1 - depth);
        if (direction === UP) return depth * BOARD_SIZE + lane;
        return (BOARD_SIZE - 1 - depth) * BOARD_SIZE + lane;
      }),
    ),
);

interface Merged {
  readonly cell: number;
  readonly catalyst: boolean;
  readonly points: number;
}

/** What two neighbouring tiles become, or null when they do not merge. */
const mergeOf = (a: number, b: number): Merged | null => {
  if (a === CATALYST && b === CATALYST) return null;
  if (a === CATALYST || b === CATALYST) {
    const material = a === CATALYST ? b : a;
    if (material === ELEMENT_COUNT) {
      return { cell: material, catalyst: true, points: CATALYST_CAP_BONUS };
    }
    return { cell: material + 1, catalyst: true, points: ELEMENTS[material]?.points ?? 0 };
  }
  if (a === b && a < ELEMENT_COUNT) {
    return { cell: a + 1, catalyst: false, points: ELEMENTS[a]?.points ?? 0 };
  }
  return null;
};

/**
 * Slides the whole board one way. Each tile takes part in at most one merge per swipe, pairs form
 * from the edge the tiles slide to, and a catalyst merges with any material but not with another
 * catalyst. Pure: returns a new board.
 */
export const slide = (board: readonly number[], direction: number): Slide => {
  const next: number[] = new Array<number>(CELL_COUNT).fill(EMPTY);
  const travel: Travel[] = [];
  const merges: Merge[] = [];
  let gained = 0;
  for (const line of LINES[direction] ?? []) {
    const tiles = line
      .map((index) => ({ index, cell: board[index] ?? EMPTY }))
      .filter((tile) => tile.cell !== EMPTY);
    let slot = 0;
    for (let i = 0; i < tiles.length; i += 1) {
      const tile = tiles[i];
      const other = tiles[i + 1];
      if (!tile) break;
      const target = line[slot] as number;
      const merged = other ? mergeOf(tile.cell, other.cell) : null;
      if (other && merged) {
        next[target] = merged.cell;
        merges.push({
          at: target,
          tier: merged.cell - 1,
          catalyst: merged.catalyst,
          points: merged.points,
        });
        gained += merged.points;
        travel.push({ from: tile.index, to: target }, { from: other.index, to: target });
        i += 1;
      } else {
        next[target] = tile.cell;
        travel.push({ from: tile.index, to: target });
      }
      slot += 1;
    }
  }
  const moved = travel.filter((leg) => leg.from !== leg.to);
  const changed = next.some((cell, index) => cell !== board[index]);
  return { board: next, travel: moved, merges, gained, changed };
};

/** Directions whose swipe changes the board, ascending. */
export const slidingDirections = (board: readonly number[]): number[] => {
  const out: number[] = [];
  for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
    if (slide(board, direction).changed) out.push(direction);
  }
  return out;
};

export const emptyCells = (board: readonly number[]): number[] =>
  board.flatMap((cell, index) => (cell === EMPTY ? [index] : []));
