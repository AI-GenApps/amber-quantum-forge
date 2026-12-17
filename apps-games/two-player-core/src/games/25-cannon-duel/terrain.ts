import type { Rng } from "@web-games/kit";
import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import {
  ARENA_WIDTH,
  GROUND_Y,
  RIDGE_CENTER_MAX,
  RIDGE_CENTER_MIN,
  RIDGE_HALF_WIDTH,
  RIDGE_HEIGHT_MAX,
  RIDGE_HEIGHT_MIN,
} from "./constants";
import type { Ridge } from "./types";

/** A random ridge between the cannons, rolled once per round. */
export const rollRidge = (rng: Rng): Ridge => ({
  center: rng.float(RIDGE_CENTER_MIN, RIDGE_CENTER_MAX),
  height: rng.float(RIDGE_HEIGHT_MIN, RIDGE_HEIGHT_MAX),
  halfWidth: RIDGE_HALF_WIDTH,
});

/** Height of the ground above the flat line at x: a smooth hill, flat outside it. */
export const ridgeHeight = (ridge: Ridge, x: number): number => {
  const offset = Math.abs(x - ridge.center);
  if (offset >= ridge.halfWidth) return 0;
  return ridge.height * (0.5 + 0.5 * Math.cos((Math.PI * offset) / ridge.halfWidth));
};

/** y (down) of the ground surface at x. */
export const surfaceY = (ridge: Ridge, x: number): number => GROUND_Y - ridgeHeight(ridge, x);

export const mirrorX = (x: number): number => ARENA_WIDTH - x;

export const mirrorPoint = (point: Point): Point => ({ x: mirrorX(point.x), y: point.y });

export const mirrorRidge = (ridge: Ridge): Ridge => ({ ...ridge, center: mirrorX(ridge.center) });

/** The ridge as seen in a seat's own frame (seat 2 sees the arena turned around). */
export const ridgeForSeat = (ridge: Ridge, seat: Seat): Ridge =>
  seat === "p1" ? ridge : mirrorRidge(ridge);

export const xForSeat = (x: number, seat: Seat): number => (seat === "p1" ? x : mirrorX(x));
