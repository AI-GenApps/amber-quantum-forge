import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { SIZE, STARTS } from "./constants";
import type { Dir, Tile } from "./types";

export const DIRS: readonly Dir[] = ["left", "right", "up", "down"];

const DELTAS: Readonly<Record<Dir, Tile>> = {
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
};

const FLIPPED: Readonly<Record<Dir, Dir>> = {
  left: "right",
  right: "left",
  up: "down",
  down: "up",
};

export const inGrid = (tile: Tile): boolean =>
  tile.col >= 0 && tile.col < SIZE && tile.row >= 0 && tile.row < SIZE;

export const sameTile = (a: Tile, b: Tile): boolean => a.col === b.col && a.row === b.row;

export const hasTile = (tiles: readonly Tile[], tile: Tile): boolean =>
  tiles.some((other) => sameTile(other, tile));

export const stepTile = (tile: Tile, dir: Dir): Tile => ({
  col: tile.col + DELTAS[dir].col,
  row: tile.row + DELTAS[dir].row,
});

/** The half turn that maps the top seat's frame onto the world frame (and back). */
export const flipTile = (tile: Tile): Tile => ({
  col: SIZE - 1 - tile.col,
  row: SIZE - 1 - tile.row,
});

export const flipDir = (dir: Dir): Dir => FLIPPED[dir];

/** A direction in the seat's own frame as a direction in the world frame. */
export const worldDir = (seat: Seat, dir: Dir): Dir => (seat === "p1" ? dir : flipDir(dir));

/** A world tile in the seat's own frame. */
export const ownTile = (seat: Seat, tile: Tile): Tile => (seat === "p1" ? tile : flipTile(tile));

export const neighbours = (tile: Tile): readonly Tile[] =>
  DIRS.map((dir) => stepTile(tile, dir)).filter(inGrid);

const allTiles = (): Tile[] =>
  Array.from({ length: SIZE * SIZE }, (_, i) => ({ col: i % SIZE, row: Math.floor(i / SIZE) }));

/** Each start has an open neighbour and every open tile can be reached from the first start. */
export const isValidLayout = (stones: readonly Tile[]): boolean => {
  const open = (tile: Tile): boolean => inGrid(tile) && !hasTile(stones, tile);
  if (stones.some((stone) => hasTile([STARTS.p1, STARTS.p2], stone))) return false;
  for (const seat of ["p1", "p2"] as const) {
    if (!neighbours(STARTS[seat]).some(open)) return false;
  }
  const seen: Tile[] = [STARTS.p1];
  for (let i = 0; i < seen.length; i += 1) {
    for (const next of neighbours(seen[i] as Tile)) {
      if (open(next) && !hasTile(seen, next)) seen.push(next);
    }
  }
  return seen.length === allTiles().filter(open).length;
};

/** A layout that is always valid, for the (unlikely) case that no roll is. */
export const FALLBACK_STONES: readonly Tile[] = [
  { col: 0, row: 1 },
  { col: 3, row: 2 },
  { col: 2, row: 1 },
];

/**
 * Three stones from the seed: two are a half-turn mirror pair, the third sits on a tile of the
 * middle two rows (an even grid has no centre tile, so three cannot be fully symmetric).
 */
export const rollStones = (rng: Rng): readonly Tile[] => {
  const tiles = allTiles();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const a = rng.pick(tiles);
    const b = flipTile(a);
    const c = rng.pick(tiles.filter((tile) => tile.row === 1 || tile.row === 2));
    const stones = [a, b, c];
    if (new Set(stones.map((t) => `${t.col},${t.row}`)).size < stones.length) continue;
    if (isValidLayout(stones)) return stones;
  }
  return FALLBACK_STONES;
};
