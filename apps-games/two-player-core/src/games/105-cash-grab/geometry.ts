import type { Seat } from "../../match/seats";
import {
  COIN_RADIUS,
  HALF,
  HEIGHT,
  HIT_PAD,
  MOUTH_DEPTH,
  MOUTH_EDGE_GAP,
  MOUTH_LEFT,
  MOUTH_RIGHT,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  WIDTH,
} from "./constants";
import type { Loot, LootKind } from "./types";

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** A point in a seat's own frame, and back (a half turn undoes itself). Seat 1's frame is the state frame. */
export const frame = (seat: Seat, p: Pt): Pt =>
  seat === "p1" ? { x: p.x, y: p.y } : { x: WIDTH - p.x, y: HEIGHT - p.y };

export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

const half = (kind: LootKind): Pt =>
  kind === "coin" ? { x: COIN_RADIUS, y: COIN_RADIUS } : { x: NOTE_WIDTH / 2, y: NOTE_HEIGHT / 2 };

/** Keeps a piece of this kind wholly on the table. */
export const clampLoot = (kind: LootKind, p: Pt): Pt => {
  const h = half(kind);
  return {
    x: Math.min(WIDTH - h.x, Math.max(h.x, p.x)),
    y: Math.min(HEIGHT - h.y, Math.max(h.y, p.y)),
  };
};

export const clampPoint = (p: Pt): Pt => ({
  x: Math.min(WIDTH, Math.max(0, p.x)),
  y: Math.min(HEIGHT, Math.max(0, p.y)),
});

/** The half of the table that belongs to `seat` (strictly past the centre line, in the seat's frame). */
export const inOwnHalf = (seat: Seat, p: Pt): boolean => frame(seat, p).y > HALF;

/** Whether a point (state frame) is inside `seat`'s safe mouth. */
export const inMouth = (seat: Seat, p: Pt): boolean => {
  const q = frame(seat, p);
  return q.x >= MOUTH_LEFT && q.x <= MOUTH_RIGHT && q.y >= HEIGHT - MOUTH_DEPTH;
};

/** Pushes a point out of `seat`'s mouth, to just outside its inner edge. Other points are unchanged. */
export const pushOutOfMouth = (seat: Seat, p: Pt): Pt => {
  if (!inMouth(seat, p)) return p;
  const q = frame(seat, p);
  return frame(seat, { x: q.x, y: HEIGHT - MOUTH_DEPTH - MOUTH_EDGE_GAP });
};

/** Whether a finger at `p` (state frame) is on `loot`, counting the hit margin around the drawing. */
export const hits = (loot: Loot, p: Pt): boolean => {
  const h = half(loot.kind);
  if (loot.kind === "coin") {
    return Math.hypot(p.x - loot.x, p.y - loot.y) <= COIN_RADIUS + HIT_PAD;
  }
  return Math.abs(p.x - loot.x) <= h.x + HIT_PAD && Math.abs(p.y - loot.y) <= h.y + HIT_PAD;
};

/** One step from `from` toward `to`, no longer than `max`. */
export const stepToward = (from: Pt, to: Pt, max: number): Pt => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= max) return { x: to.x, y: to.y };
  return { x: from.x + (dx / dist) * max, y: from.y + (dy / dist) * max };
};
