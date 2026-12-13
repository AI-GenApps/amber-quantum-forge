import { COLS, MAX_JUMP, MAX_TIER } from "./constants";
import type { Cell, Fall, FuseEvent, SettleEvent } from "./types";

/** A mutable working board: `cols[c][r]` is the tier at column c, row r (row 0 is the bottom). */
export type Cols = number[][];

export interface Group {
  readonly tier: number;
  /** In scan order: bottom row first, then left to right. `cells[0]` is the anchor. */
  readonly cells: readonly Cell[];
}

export const copyCols = (cols: readonly (readonly number[])[]): Cols => cols.map((c) => [...c]);

/** Tier of the group that `size` equal tiles of `tier` fuse into. */
export const fusedTier = (tier: number, size: number): number =>
  Math.min(MAX_TIER, tier + Math.min(size - 1, MAX_JUMP));

/** Points of one fuse: `2^toTier` times the link number (the combo multiplier). */
export const fusePoints = (toTier: number, link: number): number => 2 ** toTier * link;

const tierAt = (cols: Cols, col: number, row: number): number => cols[col]?.[row] ?? 0;

const tallest = (cols: Cols): number => cols.reduce((max, c) => Math.max(max, c.length), 0);

/**
 * Every set of two or more equal tiles that touch orthogonally, in scan order of their first
 * cell. Tiles are connected through chains of equal neighbours, so a group may bend.
 */
export const findGroups = (cols: Cols): Group[] => {
  const seen = new Set<number>();
  const key = (col: number, row: number): number => row * COLS + col;
  const groups: Group[] = [];
  for (let row = 0; row < tallest(cols); row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tier = tierAt(cols, col, row);
      if (tier === 0 || seen.has(key(col, row))) continue;
      const cells: Cell[] = [];
      const stack: Cell[] = [{ col, row }];
      seen.add(key(col, row));
      for (let cell = stack.pop(); cell !== undefined; cell = stack.pop()) {
        cells.push(cell);
        const near: Cell[] = [
          { col: cell.col - 1, row: cell.row },
          { col: cell.col + 1, row: cell.row },
          { col: cell.col, row: cell.row - 1 },
          { col: cell.col, row: cell.row + 1 },
        ];
        for (const next of near) {
          if (tierAt(cols, next.col, next.row) !== tier || seen.has(key(next.col, next.row))) {
            continue;
          }
          seen.add(key(next.col, next.row));
          stack.push(next);
        }
      }
      if (cells.length > 1) {
        cells.sort((a, b) => a.row - b.row || a.col - b.col);
        groups.push({ tier, cells });
      }
    }
  }
  return groups;
};

export interface Resolution {
  /** Fuse events then settle events, in order. */
  readonly events: readonly (FuseEvent | SettleEvent)[];
  readonly points: number;
  /** Number of chain links (rounds in which something fused). */
  readonly links: number;
  readonly highest: number;
}

/**
 * Resolves chain reactions on `cols` in place, starting from the tile that just landed at `landing`.
 *
 * Order of a chain, in rounds (a link per round):
 * 1. Find every group of 2+ equal tiles (flood fill over orthogonal neighbours). The board was
 *    stable before the drop, so the first round has only the group of the landing tile.
 * 2. Each group fuses into ONE tile of `fusedTier(tier, size)` at its anchor: the landing cell in
 *    the first round, otherwise the group's first cell in scan order (lowest row, then leftmost).
 *    All other cells of the group are removed. Groups of one round are disjoint and share the
 *    round's multiplier (the link number).
 * 3. Gravity settles every column (tiles above removed cells fall).
 * 4. Repeat until no group is left. Each round removes at least one tile, so it terminates.
 */
export const resolve = (cols: Cols, landing: Cell, highestBefore: number): Resolution => {
  const events: (FuseEvent | SettleEvent)[] = [];
  let points = 0;
  let link = 0;
  let highest = highestBefore;
  for (let groups = findGroups(cols); groups.length > 0; groups = findGroups(cols)) {
    link += 1;
    const removed = cols.map(() => new Set<number>());
    for (const group of groups) {
      const first = group.cells[0] as Cell;
      const at =
        link === 1 && group.cells.some((c) => c.col === landing.col && c.row === landing.row)
          ? landing
          : first;
      const toTier = fusedTier(group.tier, group.cells.length);
      const gained = fusePoints(toTier, link);
      points += gained;
      highest = Math.max(highest, toTier);
      for (const cell of group.cells) {
        if (cell.col !== at.col || cell.row !== at.row) removed[cell.col]?.add(cell.row);
      }
      (cols[at.col] as number[])[at.row] = toTier;
      events.push({
        type: "fuse",
        link,
        multiplier: link,
        tier: group.tier,
        toTier,
        size: group.cells.length,
        cells: group.cells,
        at,
        points: gained,
      });
    }
    const falls: Fall[] = [];
    for (let col = 0; col < COLS; col += 1) {
      const gone = removed[col] as Set<number>;
      if (gone.size === 0) continue;
      const column = cols[col] as number[];
      const kept: number[] = [];
      column.forEach((tier, row) => {
        if (gone.has(row)) return;
        if (row !== kept.length) falls.push({ col, from: row, to: kept.length, tier });
        kept.push(tier);
      });
      cols[col] = kept;
    }
    events.push({ type: "settle", link, falls });
  }
  return { events, points, links: link, highest };
};
