import type { Seat } from "../../match/seats";
import { HEIGHT, WIDTH } from "./constants";
import type { Mover, Point } from "./types";

/** Seat 2 sees the rink turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: Point): Point =>
  seat === "p1" ? point : { x: WIDTH - point.x, y: HEIGHT - point.y };

export const fromWorld = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

export const moverFromWorld = (seat: Seat, mover: Mover): Mover =>
  seat === "p1" ? mover : { x: WIDTH - mover.x, y: HEIGHT - mover.y, vx: -mover.vx, vy: -mover.vy };
