import type { Seat } from "../../match/seats";
import { PITCH_H, PITCH_W } from "./constants";
import type { Layout, Piece } from "./types";

/** Seat 2 sits across the pitch: its own frame is the world turned half a turn. */
export const toFrame = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: PITCH_W - x, y: PITCH_H - y };

/** A vector (no origin) in the seat's frame, from the world frame or back (the half turn is its own inverse). */
export const turnVector = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: 0 - x, y: 0 - y };

export const turnPiece = (seat: Seat, piece: Piece): Piece => {
  const at = toFrame(seat, piece.x, piece.y);
  const v = turnVector(seat, piece.vx, piece.vy);
  return { x: at.x, y: at.y, vx: v.x, vy: v.y };
};

/** The layout as `seat` sees it: its own discs are `low`, defending the bottom goal. */
export const layoutFor = (seat: Seat, layout: Layout): Layout =>
  seat === "p1"
    ? layout
    : {
        low: layout.high.map((piece) => turnPiece(seat, piece)),
        high: layout.low.map((piece) => turnPiece(seat, piece)),
        ball: turnPiece(seat, layout.ball),
      };
