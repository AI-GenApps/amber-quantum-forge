import type { Seat } from "../../match/seats";
import { HEIGHT, WIDTH } from "./constants";
import type { Ball, Brick } from "./types";

/** Seat 2 sees the court turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: WIDTH - point.x, y: HEIGHT - point.y };

export const fromWorld = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

export const ballFromWorld = (seat: Seat, ball: Ball) =>
  seat === "p1"
    ? { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, live: ball.out === 0 }
    : {
        x: WIDTH - ball.x,
        y: HEIGHT - ball.y,
        vx: -ball.vx,
        vy: -ball.vy,
        live: ball.out === 0,
      };

export const brickFromWorld = (seat: Seat, brick: Brick): Brick =>
  seat === "p1" ? brick : { ...brick, x: WIDTH - brick.x, y: HEIGHT - brick.y };
