import type { Seat } from "../../match/seats";
import { TABLE_LENGTH, TABLE_WIDTH } from "./constants";
import type { Ball, Point } from "./types";

/** Seat 2 sees the table turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: Point): Point =>
  seat === "p1" ? point : { x: TABLE_WIDTH - point.x, y: TABLE_LENGTH - point.y };

export const fromWorld = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

/** A velocity turns with the table but does not shift. */
export const velocityFromWorld = (
  seat: Seat,
  v: { readonly vx: number; readonly vy: number },
): { readonly vx: number; readonly vy: number } => (seat === "p1" ? v : { vx: -v.vx, vy: -v.vy });

export const ballFromWorld = (seat: Seat, ball: Ball): Ball => ({
  ...fromWorld(seat, ball),
  ...velocityFromWorld(seat, ball),
  spin: ball.spin,
});
