import type { Seat } from "../../match/seats";
import { PITCH_HEIGHT, PITCH_WIDTH } from "./constants";
import type { Mover } from "./types";

/** Seat 2 sees the pitch turned half a turn; the same call maps either way. */
export const moverToWorld = (seat: Seat, mover: Mover): Mover =>
  seat === "p1"
    ? mover
    : {
        x: PITCH_WIDTH - mover.x,
        y: PITCH_HEIGHT - mover.y,
        vx: -mover.vx,
        vy: -mover.vy,
      };

export const moverFromWorld = (
  ...args: Parameters<typeof moverToWorld>
): ReturnType<typeof moverToWorld> => moverToWorld(...args);

/**
 * A stick in the seat's own frame (y toward the rival goal) as a world vector: seat 1 pushes
 * toward the top of the pitch, seat 2 toward the bottom.
 */
export const stickToWorld = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y: 0 - y } : { x: 0 - x, y };
