import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { HAND_MAX, HAND_MIN, LENGTH, WIDTH } from "./constants";

/** Seat 2 sees the field turned half a turn; the same call maps either way. */
export const turnPoint = (seat: Seat, point: Point): Point =>
  seat === "p1" ? { x: point.x, y: point.y } : { x: WIDTH - point.x, y: LENGTH - point.y };

export const turnVector = (seat: Seat, vector: Point): Point =>
  seat === "p1" ? { x: vector.x, y: vector.y } : { x: -vector.x, y: -vector.y };

/** The hand's world x for a fraction 0 to 1 of the hand line in the seat's own frame. */
export const handX = (seat: Seat, fraction: number): number => {
  const along = HAND_MIN + (HAND_MAX - HAND_MIN) * Math.min(1, Math.max(0, fraction));
  return seat === "p1" ? along : WIDTH - along;
};

/** The fraction 0 to 1 of the hand line in the seat's own frame for a world x. */
export const fractionOfHand = (seat: Seat, x: number): number => {
  const along = seat === "p1" ? x : WIDTH - x;
  return (along - HAND_MIN) / (HAND_MAX - HAND_MIN);
};

const side = (a: Point, b: Point, c: Point): number =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

const within = (v: number, p: number, q: number): boolean =>
  v >= Math.min(p, q) && v <= Math.max(p, q);

/** Whether segment a-b crosses segment c-d (touching counts, and so does lying along each other). */
export const segmentsCross = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const d1 = side(a, b, c);
  const d2 = side(a, b, d);
  const d3 = side(c, d, a);
  const d4 = side(c, d, b);
  if (d1 === 0 && d2 === 0 && d3 === 0 && d4 === 0) {
    const overlapX = within(c.x, a.x, b.x) || within(a.x, c.x, d.x);
    const overlapY = within(c.y, a.y, b.y) || within(a.y, c.y, d.y);
    return overlapX && overlapY;
  }
  return d1 * d2 <= 0 && d3 * d4 <= 0;
};

/** How far `center` is from the infinite line through `from` along the unit direction (dx, dy). */
export const offsetFromLine = (from: Point, dx: number, dy: number, center: Point): number =>
  Math.abs((center.x - from.x) * dy - (center.y - from.y) * dx);

/** The point on the line through `from` along (dx, dy) that is nearest `center`. */
export const nearestOnLine = (from: Point, dx: number, dy: number, center: Point): Point => {
  const along = (center.x - from.x) * dx + (center.y - from.y) * dy;
  return { x: from.x + dx * along, y: from.y + dy * along };
};
