import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { TABLE_H, TABLE_W } from "./constants";

/** Seat 2 sees the table turned half a turn; the same call maps either way. */
export const turnPoint = (seat: Seat, point: Point): Point =>
  seat === "p1" ? { x: point.x, y: point.y } : { x: TABLE_W - point.x, y: TABLE_H - point.y };

/** A vector (a pull, a velocity) turned the same way. */
export const turnVector = (seat: Seat, vector: Point): Point =>
  seat === "p1" ? { x: vector.x, y: vector.y } : { x: -vector.x, y: -vector.y };

/** The group a ball belongs to: a seat for 1 to 14, "black" for 15, "cue" for 0. */
export const ownerOf = (id: number): Seat | "black" | "cue" => {
  if (id === 0) return "cue";
  if (id === 15) return "black";
  return id <= 7 ? "p1" : "p2";
};
