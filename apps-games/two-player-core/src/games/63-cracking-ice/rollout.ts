import {
  ACCEL,
  BROKEN,
  CHAR_R,
  COLS,
  CRACK_TICKS,
  DT,
  FLOOR_H,
  FLOOR_W,
  MAX_SPEED,
  ROWS,
  TILE,
  WHOLE,
} from "./constants";
import { reachableTiles, tileIndexAt } from "./floor";
import type { IceView } from "./types";

/** Steps simulated per chunk in a rollout; coarse on purpose, the bot only needs the shape of the future. */
export const CHUNK = 3;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rollout {
  /** Steps until the bot's character stands on a broken tile, or null if it survives the horizon. */
  readonly meFellAt: number | null;
  /** Steps until the rival does (rival keeps its current velocity), or null. */
  readonly rivalFellAt: number | null;
  /** Time spent on cracked tiles, each chunk weighted by how close the tile was to breaking (0 to 1). */
  readonly risk: number;
  readonly tiles: readonly number[];
  readonly me: Point;
  readonly rival: Point;
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

const keepOn = (x: number, y: number): Point => ({
  x: clamp(x, CHAR_R, FLOOR_W - CHAR_R),
  y: clamp(y, CHAR_R, FLOOR_H - CHAR_R),
});

/**
 * Plays the bot's own copy of the floor forward: it holds the stick at `dir` (a unit vector in
 * view coordinates, y down) at the speed cap, the rival coasts at its current velocity, tiles age
 * with the core's own rule (crack on the first step, break after `CRACK_TICKS`).
 */
export const rollout = (view: IceView, dir: Point, horizon: number): Rollout => {
  const mine = view.skaters[view.you];
  const rivalSeat = view.you === "p1" ? "p2" : "p1";
  const theirs = view.skaters[rivalSeat];
  const tiles = view.tiles.slice();
  let me = { x: mine.x, y: mine.y };
  let rival = { x: theirs.x, y: theirs.y };
  let meFellAt: number | null = null;
  let rivalFellAt: number | null = null;
  let risk = 0;
  let vx = mine.vx;
  let vy = mine.vy;
  const turn = ACCEL * DT * CHUNK;
  for (let t = CHUNK; t <= horizon; t += CHUNK) {
    // Same slide as the core: the velocity runs toward the stick's target at the acceleration cap.
    const gapX = dir.x * MAX_SPEED - vx;
    const gapY = dir.y * MAX_SPEED - vy;
    const gap = Math.hypot(gapX, gapY);
    const scale = gap > turn ? turn / gap : 1;
    vx += gapX * scale;
    vy += gapY * scale;
    me = keepOn(me.x + vx * DT * CHUNK, me.y + vy * DT * CHUNK);
    rival = keepOn(rival.x + theirs.vx * DT * CHUNK, rival.y + theirs.vy * DT * CHUNK);
    for (let i = 0; i < tiles.length; i += 1) {
      const tile = tiles[i] as number;
      if (tile > 0) tiles[i] = Math.max(0, tile - CHUNK);
    }
    for (const spot of [me, rival]) {
      const index = tileIndexAt(spot.x, spot.y);
      if (tiles[index] === WHOLE) tiles[index] = CRACK_TICKS;
    }
    const under = tiles[tileIndexAt(me.x, me.y)] as number;
    if (under > 0) risk += (CRACK_TICKS - under + 1) / CRACK_TICKS;
    if (meFellAt === null && under === BROKEN) meFellAt = t;
    if (rivalFellAt === null && tiles[tileIndexAt(rival.x, rival.y)] === BROKEN) rivalFellAt = t;
    if (meFellAt !== null) break;
  }
  return { meFellAt, rivalFellAt, risk, tiles, me, rival };
};

/** Tiles each side can still reach at the end of a rollout. */
export const regions = (run: Rollout): { mine: number; theirs: number } => ({
  mine: reachableTiles(run.tiles, tileIndexAt(run.me.x, run.me.y)),
  theirs: reachableTiles(run.tiles, tileIndexAt(run.rival.x, run.rival.y)),
});

/** Whole tiles within two tiles of the end of a rollout: room left to run. */
export const room = (run: Rollout): number => {
  const centre = tileIndexAt(run.me.x, run.me.y);
  const col = centre % COLS;
  const row = Math.floor(centre / COLS);
  let count = 0;
  for (let r = Math.max(0, row - 2); r <= Math.min(ROWS - 1, row + 2); r += 1) {
    for (let c = Math.max(0, col - 2); c <= Math.min(COLS - 1, col + 2); c += 1) {
      if (run.tiles[r * COLS + c] === WHOLE) count += 1;
    }
  }
  return count;
};

/** What lies one tile past the rival in direction `dir`: the tile a shove would send it onto. */
export const tileBeyond = (view: IceView, dir: Point): number => {
  const rival = view.skaters[view.you === "p1" ? "p2" : "p1"];
  return view.tiles[tileIndexAt(rival.x + dir.x * TILE, rival.y + dir.y * TILE)] ?? WHOLE;
};
