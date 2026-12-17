import type { Seat } from "../../match/seats";
import { TABLE_HEIGHT, TABLE_WIDTH } from "./constants";
import type { Ball } from "./types";

/** Seat 2 sees the table turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: TABLE_WIDTH - point.x, y: TABLE_HEIGHT - point.y };

export const fromWorld = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

const ballToWorld = (seat: Seat, ball: Ball): Ball =>
  seat === "p1"
    ? ball
    : {
        x: TABLE_WIDTH - ball.x,
        y: TABLE_HEIGHT - ball.y,
        vx: -ball.vx,
        vy: -ball.vy,
      };

export const ballFromWorld = (
  ...args: Parameters<typeof ballToWorld>
): ReturnType<typeof ballToWorld> => ballToWorld(...args);
