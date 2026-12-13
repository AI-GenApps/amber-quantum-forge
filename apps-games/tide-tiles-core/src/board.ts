import { CELLS, MAX_TIER, type Move, SIZE, type TideEvent } from "./types";

/** Number of rows that are not under water. */
export const activeRows = (tide: number): number => SIZE - tide;

/** True when the cell lies in a row that is under water. */
export const isFrozenCell = (tide: number, cell: number): boolean =>
  Math.floor(cell / SIZE) >= activeRows(tide);

/** The tile value shown to players (accessibility labels, score): `2 ** tier`. */
export const tileValue = (tier: number): number => 2 ** tier;

/**
 * The lines a swipe slides along, each listed from the edge the tiles move towards. Only rows above
 * the water take part: a submerged row is a wall (its tiles neither move nor merge and nothing
 * slides into or through it).
 */
export const lines = (move: Move, rows: number): number[][] => {
  const out: number[][] = [];
  for (let k = 0; k < SIZE; k += 1) {
    const line: number[] = [];
    if (move === 0 || move === 2) {
      for (let r = 0; r < rows; r += 1) line.push((move === 0 ? r : rows - 1 - r) * SIZE + k);
    } else if (k < rows) {
      for (let c = 0; c < SIZE; c += 1) line.push(k * SIZE + (move === 3 ? c : SIZE - 1 - c));
    }
    if (line.length > 0) out.push(line);
  }
  return out;
};

export interface SlideOutcome {
  readonly board: readonly number[];
  readonly changed: boolean;
  readonly points: number;
  /** The highest tier created by a merge in this swipe, 0 when nothing merged. */
  readonly mergedTier: number;
  readonly events: readonly TideEvent[];
}

interface Tile {
  tier: number;
  from: number[];
}

/** Slides and merges one line; each tile merges at most once. */
const slideLine = (board: readonly number[], line: readonly number[]): Tile[] => {
  const tiles: Tile[] = [];
  for (const cell of line) {
    const tier = board[cell] as number;
    if (tier === 0) continue;
    const last = tiles[tiles.length - 1];
    if (last && last.tier === tier && last.from.length === 1 && tier < MAX_TIER) {
      last.tier += 1;
      last.from.push(cell);
    } else {
      tiles.push({ tier, from: [cell] });
    }
  }
  return tiles;
};

/** Applies a swipe to the board above the water (pure, no spawn, no tide). */
export const slide = (board: readonly number[], move: Move, tide: number): SlideOutcome => {
  const next = board.slice();
  const events: TideEvent[] = [];
  let points = 0;
  let mergedTier = 0;
  for (const line of lines(move, activeRows(tide))) {
    const tiles = slideLine(board, line);
    line.forEach((cell, i) => {
      const tile = tiles[i];
      next[cell] = tile ? tile.tier : 0;
      if (!tile) return;
      for (const from of tile.from) {
        if (from !== cell) events.push({ type: "slide", from, to: cell });
      }
      if (tile.from.length === 2) {
        const gained = tileValue(tile.tier);
        points += gained;
        mergedTier = Math.max(mergedTier, tile.tier);
        events.push({ type: "merge", at: cell, tier: tile.tier, points: gained });
      }
    });
  }
  return {
    board: next,
    changed: next.some((tier, i) => tier !== board[i]),
    points,
    mergedTier,
    events,
  };
};

/** Empty cells above the water, in index order. */
export const openCells = (board: readonly number[], tide: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < CELLS; i += 1) if (board[i] === 0 && !isFrozenCell(tide, i)) out.push(i);
  return out;
};

/** The cells of a row that hold a tile. */
export const tilesInRow = (board: readonly number[], row: number): number[] =>
  Array.from({ length: SIZE }, (_, c) => row * SIZE + c).filter((cell) => board[cell] !== 0);
