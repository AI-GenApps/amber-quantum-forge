import type { TideEvent } from "@web-games/tide-tiles-core";

/** How a tile enters the board; drives its CSS animation. */
export type TileFx = "none" | "spawn" | "merged";

export interface TileModel {
  readonly id: number;
  readonly cell: number;
  readonly tier: number;
  readonly fx: TileFx;
  /** A merged-away tile: it slides to its partner, then is removed once the slide is done. */
  readonly ghost: boolean;
}

export interface Tiles {
  readonly list: readonly TileModel[];
  readonly nextId: number;
}

export const tilesFromBoard = (board: readonly number[], firstId = 1): Tiles => {
  const list: TileModel[] = [];
  let nextId = firstId;
  board.forEach((tier, cell) => {
    if (tier > 0) list.push({ id: nextId++, cell, tier, fx: "none", ghost: false });
  });
  return { list, nextId };
};

const consistent = (list: readonly TileModel[], board: readonly number[]): boolean => {
  const live = list.filter((tile) => !tile.ghost);
  if (live.length !== board.filter((tier) => tier > 0).length) return false;
  return live.every((tile) => board[tile.cell] === tile.tier);
};

/**
 * The tiles after one swipe. Tiles keep their ids when they only slide (so CSS transitions move
 * them), merged-away tiles stay as ghosts at the merge cell until the slide is done, and merged and
 * spawned tiles are new. If the events do not explain the board the tiles are rebuilt from it.
 */
export const advanceTiles = (
  previous: Tiles,
  events: readonly TideEvent[],
  board: readonly number[],
): Tiles => {
  const slides = new Map<number, number>();
  const merges = new Map<number, number>();
  const spawns: Array<{ at: number; tier: number }> = [];
  for (const event of events) {
    if (event.type === "slide") slides.set(event.from, event.to);
    else if (event.type === "merge") merges.set(event.at, event.tier);
    else if (event.type === "spawn") spawns.push({ at: event.at, tier: event.tier });
  }
  let nextId = previous.nextId;
  const list: TileModel[] = [];
  for (const tile of previous.list) {
    if (tile.ghost) continue;
    const cell = slides.get(tile.cell) ?? tile.cell;
    list.push({ ...tile, cell, fx: "none", ghost: merges.has(cell) });
  }
  for (const [at, tier] of merges) {
    list.push({ id: nextId++, cell: at, tier, fx: "merged", ghost: false });
  }
  for (const spawn of spawns) {
    list.push({ id: nextId++, cell: spawn.at, tier: spawn.tier, fx: "spawn", ghost: false });
  }
  if (!consistent(list, board)) return tilesFromBoard(board, nextId);
  return { list, nextId };
};

export const withoutGhosts = (tiles: Tiles): Tiles => ({
  list: tiles.list.filter((tile) => !tile.ghost),
  nextId: tiles.nextId,
});
