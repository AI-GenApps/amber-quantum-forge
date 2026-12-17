import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { SIZE } from "./constants";

/** Seat 2 sees the board turned half a turn; the same call maps either way. */
export const turnPoint = (seat: Seat, point: Point): Point =>
  seat === "p1" ? { x: point.x, y: point.y } : { x: SIZE - point.x, y: SIZE - point.y };

/** A vector (a pull, a velocity) turned the same way. */
export const turnVector = (seat: Seat, vector: Point): Point =>
  seat === "p1" ? { x: vector.x, y: vector.y } : { x: -vector.x, y: -vector.y };
