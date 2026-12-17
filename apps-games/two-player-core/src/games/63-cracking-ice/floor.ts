import { BROKEN, COLS, FLOOR_H, FLOOR_W, ROWS, TILE, TILE_COUNT } from "./constants";

/** Index of the tile under (x, y), or -1 off the floor. */
export const tileIndexAt = (x: number, y: number): number => {
  if (x < 0 || y < 0 || x >= FLOOR_W || y >= FLOOR_H) return -1;
  return Math.floor(y / TILE) * COLS + Math.floor(x / TILE);
};

/** The tile list turned half a turn: what the top seat sees, with its own start at the bottom. */
export const turnTiles = (tiles: readonly number[]): number[] => tiles.slice().reverse();

/** Number of tiles a character on `start` can walk to over tiles that are not broken. */
export const reachableTiles = (tiles: readonly number[], start: number): number => {
  if (start < 0 || tiles[start] === BROKEN) return 0;
  const seen = new Uint8Array(TILE_COUNT);
  const stack = [start];
  seen[start] = 1;
  let count = 0;
  while (stack.length > 0) {
    const index = stack.pop() as number;
    count += 1;
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const near = [
      col > 0 ? index - 1 : -1,
      col < COLS - 1 ? index + 1 : -1,
      row > 0 ? index - COLS : -1,
      row < ROWS - 1 ? index + COLS : -1,
    ];
    for (const next of near) {
      if (next < 0 || seen[next] === 1 || tiles[next] === BROKEN) continue;
      seen[next] = 1;
      stack.push(next);
    }
  }
  return count;
};
