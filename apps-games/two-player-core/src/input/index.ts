import type { Seat } from "../match";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The same spot seen from the opposite side of a region: rotated 180 degrees. */
export const mirrorPoint = (point: Point, size: Size): Point => ({
  x: size.width - point.x,
  y: size.height - point.y,
});

/**
 * Turns a point in screen space of a seat's region into the seat's own frame, where the seat
 * always plays "up" the screen. Seat 1 is already upright; seat 2's region is rotated 180 degrees.
 */
export const toSeatPoint = (seat: Seat, point: Point, size: Size): Point =>
  seat === "p1" ? point : mirrorPoint(point, size);
