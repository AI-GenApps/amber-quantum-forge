import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { BOARD_H, BOARD_W, BRUSH_RADIUS, COLOURS, type Point, type SplatView } from "./types";

/** Rows of the lawnmower sweep: spacing (about 2.99 cells) is under the brush width (3.2). */
export const SWEEP_ROWS = 14;
const LEFT = BRUSH_RADIUS;
const RIGHT = BOARD_W - BRUSH_RADIUS;
const ROW_GAP = (BOARD_H - 2 * BRUSH_RADIUS) / (SWEEP_ROWS - 1);

/** Blocks the medium and hard bots aim at: 6 by 6 cells, on a grid of 3 cells. */
export const BLOCK = 6;
export const BLOCK_STRIDE = 3;
/** A hard-bot target block must hold at least this many cells that are not its colour. */
export const MIN_TARGET_CELLS = 18;
/** Cells painted by the rival within this many steps (5 s) count extra for the hard bot. */
export const RECENT_STEPS = 300;

/** The n-th waypoint of the lawnmower sweep, starting at the seat's own end of the board. */
export const sweepPoint = (seat: Seat, n: number): Point => {
  const row = Math.floor(n / 2);
  const period = 2 * (SWEEP_ROWS - 1);
  const lane = row % period;
  const index = lane < SWEEP_ROWS ? lane : period - lane;
  const y =
    seat === "p1" ? BOARD_H - BRUSH_RADIUS - index * ROW_GAP : BRUSH_RADIUS + index * ROW_GAP;
  const side = n % 4 === 0 || n % 4 === 3 ? LEFT : RIGHT;
  return { x: side, y };
};

export interface Block {
  readonly x: number;
  readonly y: number;
  /** Cells in the block not painted in the seat's colour. */
  readonly open: number;
  /** Cells in the block the rival painted within the last 5 s. */
  readonly fresh: number;
}

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

/** Every 6 by 6 block on a 3-cell grid, with its open and freshly rival-painted cells counted. */
export const scanBlocks = (view: SplatView): Block[] => {
  const own = COLOURS[view.you];
  const blocks: Block[] = [];
  for (let by = 0; by + BLOCK <= BOARD_H; by += BLOCK_STRIDE) {
    for (let bx = 0; bx + BLOCK <= BOARD_W; bx += BLOCK_STRIDE) {
      let open = 0;
      let fresh = 0;
      for (let y = by; y < by + BLOCK; y += 1) {
        for (let x = bx; x < bx + BLOCK; x += 1) {
          const index = y * BOARD_W + x;
          const owner = view.board[index] ?? 0;
          if (owner === own) continue;
          open += 1;
          if (owner !== 0 && view.tick - (view.stamp[index] ?? 0) <= RECENT_STEPS) fresh += 1;
        }
      }
      blocks.push({ x: bx, y: by, open, fresh });
    }
  }
  return blocks;
};

const distance = (a: Point, block: Block): number =>
  Math.hypot(block.x + BLOCK / 2 - a.x, block.y + BLOCK / 2 - a.y);

/** Ties between equally good blocks are broken among this many of the nearest, so two bots differ. */
const TIE_CHOICES = 3;
/** The hard bot adds up to this much noise (in cells of distance) to each block's cost. */
const COST_NOISE = 3;

/** Medium: a block with the most cells that are not the seat's colour, one of the nearest on a tie. */
export const fullestBlock = (view: SplatView, blocks: readonly Block[], rng: Rng): Block | null => {
  const here = view.rollers[view.you];
  const most = Math.max(0, ...blocks.map((block) => block.open));
  if (most === 0) return null;
  const ties = blocks
    .filter((block) => block.open === most)
    .sort((a, b) => distance(here, a) - distance(here, b));
  return rng.pick(ties.slice(0, TIE_CHOICES));
};

/**
 * Hard: the nearest block with at least 18 open cells, where cells the rival just painted pull
 * the choice closer; when no block is that open, the fullest one.
 */
export const nearestBlock = (view: SplatView, blocks: readonly Block[], rng: Rng): Block | null => {
  const here = view.rollers[view.you];
  let best: Block | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const block of blocks) {
    if (block.open < MIN_TARGET_CELLS) continue;
    const cost = distance(here, block) - 0.25 * block.fresh + rng.float(0, COST_NOISE);
    if (cost < bestCost) {
      best = block;
      bestCost = cost;
    }
  }
  return best ?? fullestBlock(view, blocks, rng);
};

/**
 * Waypoints that paint a block with two lanes 3 cells apart (no unpainted stripe), entering from
 * the nearer side and walking back and forth.
 */
export const blockLanes = (block: Block, from: Point): Point[] => {
  const y1 = clamp(block.y + 1.5, LEFT, BOARD_H - LEFT);
  const y2 = clamp(block.y + 4.5, LEFT, BOARD_H - LEFT);
  const near = clamp(block.x + 1, LEFT, RIGHT);
  const far = clamp(block.x + BLOCK - 1, LEFT, RIGHT);
  const leftFirst = Math.abs(from.x - near) <= Math.abs(from.x - far);
  const [a, b] = leftFirst ? [near, far] : [far, near];
  const firstY = Math.abs(from.y - y1) <= Math.abs(from.y - y2) ? [y1, y2] : [y2, y1];
  const [lane1, lane2] = firstY as [number, number];
  return [
    { x: a, y: lane1 },
    { x: b, y: lane1 },
    { x: b, y: lane2 },
    { x: a, y: lane2 },
  ];
};
