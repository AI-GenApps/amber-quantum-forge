import type { Rng } from "@web-games/kit";
import {
  BLOCK_W_MAX,
  BLOCK_W_MIN,
  FIRST_ROW,
  FISH_R,
  LANE_W,
  MAX_REACH,
  MIN_FREE_SPAN,
  ROW_LIMIT,
  ROW_SPACING_MAX,
  ROW_SPACING_MIN,
} from "./constants";
import type { Block, Row, Span } from "./types";

/** The open water between blocks, left to right (blocks may overlap). */
export const freeSpans = (blocks: readonly Block[]): Span[] => {
  const sorted = [...blocks].sort((p, q) => p.x0 - q.x0);
  const spans: Span[] = [];
  let edge = 0;
  for (const block of sorted) {
    if (block.x0 > edge) spans.push({ a: edge, b: block.x0 });
    edge = Math.max(edge, block.x1);
  }
  if (edge < LANE_W) spans.push({ a: edge, b: LANE_W });
  return spans;
};

/** Where the fish centre may be inside a span without touching the coral, with a safety margin. */
export const usableSpan = (span: Span, margin = 0): Span => ({
  a: span.a + FISH_R + margin,
  b: span.b - FISH_R - margin,
});

const widest = (spans: readonly Span[]): number =>
  spans.reduce((best, span) => Math.max(best, span.b - span.a), 0);

/** Sideways distance between the closest usable parts of two rows. */
export const reachBetween = (from: readonly Span[], to: readonly Span[]): number => {
  let best = Number.POSITIVE_INFINITY;
  for (const s of from) {
    for (const t of to) {
      const p = usableSpan(s);
      const q = usableSpan(t);
      best = Math.min(best, Math.max(0, Math.max(p.a, q.a) - Math.min(p.b, q.b)));
    }
  }
  return best;
};

const rollBlocks = (rng: Rng): Block[] => {
  const count = 1 + rng.int(3);
  return Array.from({ length: count }, () => {
    const w = rng.float(BLOCK_W_MIN, BLOCK_W_MAX);
    const x0 = rng.float(0, LANE_W - w);
    return { x0, x1: x0 + w };
  });
};

/** One narrow block at the left edge: 88 units of open water, within 12 units of any row's. */
const FALLBACK: readonly Block[] = [{ x0: 0, x1: BLOCK_W_MIN }];

const acceptable = (free: readonly Span[], previous: Row | null): boolean =>
  widest(free) >= MIN_FREE_SPAN &&
  (previous === null || reachBetween(previous.free, free) <= MAX_REACH);

/**
 * A row of 1 to 3 blocks with a free span of at least 30 units, and open water within reach of the
 * previous row's, so a path always exists. After `tries` failed rolls it takes the fallback row.
 */
export const makeRow = (rng: Rng, id: number, y: number, previous: Row | null, tries = 40): Row => {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const blocks = rollBlocks(rng);
    const free = freeSpans(blocks);
    if (acceptable(free, previous)) return { id, y, blocks, free };
  }
  return { id, y, blocks: FALLBACK, free: freeSpans(FALLBACK) };
};

/** Every row of a round, one every 40 to 70 units, far past what a 60 s swim covers. */
export const generateRows = (rng: Rng): Row[] => {
  const rows: Row[] = [];
  let y = FIRST_ROW;
  while (y <= ROW_LIMIT) {
    rows.push(makeRow(rng, rows.length, y, rows[rows.length - 1] ?? null));
    y += rng.float(ROW_SPACING_MIN, ROW_SPACING_MAX);
  }
  return rows;
};
