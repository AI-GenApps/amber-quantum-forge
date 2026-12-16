import type { Seat } from "../../match/seats";
import { POOL_H, POOL_W } from "./constants";
import type { Mover, Vec } from "./types";

/** The same point after half a turn of the pool (seat 2's view of the world, and back). */
export const turn = (p: Vec): Vec => ({ x: POOL_W - p.x, y: POOL_H - p.y });

export const turnMover = (m: Mover): Mover => ({ ...turn(m), vx: 0 - m.vx, vy: 0 - m.vy });

/** A mover in the seat's own frame. */
export const toSeat = (seat: Seat, m: Mover): Mover => (seat === "p1" ? m : turnMover(m));

/** A seat's stick (x right, y up on its own screen) as a world vector of length at most 1. */
export const stickToWorld = (seat: Seat, x: number, y: number): Vec => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: cx * scale, y: -cy * scale } : { x: -cx * scale, y: cy * scale };
};

export const stickFromWorld = (seat: Seat, stick: Vec): Vec =>
  seat === "p1" ? { x: stick.x, y: -stick.y } : { x: -stick.x, y: stick.y };
