import type { Seat } from "../../match/seats";
import { RINK_HEIGHT, RINK_WIDTH } from "./constants";
import type { Vec } from "./types";

/** A point in the seat's own frame (own bird at the bottom) and in the world: a half turn, its own inverse. */
export const turnPoint = (seat: Seat, p: Vec): Vec =>
  seat === "p1" ? p : { x: RINK_WIDTH - p.x, y: RINK_HEIGHT - p.y };

/** A velocity or direction under the same half turn. */
export const turnVelocity = (seat: Seat, v: Vec): Vec => (seat === "p1" ? v : { x: -v.x, y: -v.y });

/**
 * The stick, in the seat's frame (x right, y toward the far side of the screen), as a world
 * direction. World y grows downward, so seat 1's "up" is world -y and seat 2's is world +y.
 */
export const stickToWorld = (seat: Seat, stick: Vec): Vec =>
  seat === "p1" ? { x: stick.x, y: -stick.y } : { x: -stick.x, y: stick.y };
