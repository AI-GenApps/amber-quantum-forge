import { BALL_R, DRAG, PUSH_X, PUSH_Y, SINK, TANK_H, TANK_W, WALL_RESTITUTION } from "./constants";
import type { Mover, Side } from "./types";

/** The kick a button gives the ball: left goes up and right, right goes up and left. */
export const pushed = (ball: Mover, side: Side | null): Mover =>
  side === null
    ? ball
    : { ...ball, vx: ball.vx + (side === "left" ? PUSH_X : 0 - PUSH_X), vy: ball.vy + PUSH_Y };

/**
 * The ball `ticks` steps on, in free flight: sink, drag toward the current and bounces off the
 * four walls. A plain integration with no rim ends, cheap enough for a bot to try many pushes.
 */
export const flyBall = (ball: Mover, current: number, ticks: number): Mover => {
  let { x, y, vx, vy } = ball;
  const dt = 1 / 60;
  for (let i = 0; i < ticks; i += 1) {
    vx += DRAG * (current - vx) * dt;
    vy += (SINK - DRAG * vy) * dt;
    x += vx * dt;
    y += vy * dt;
    if (x < BALL_R || x > TANK_W - BALL_R) {
      x = x < BALL_R ? 2 * BALL_R - x : 2 * (TANK_W - BALL_R) - x;
      vx = 0 - vx * WALL_RESTITUTION;
    }
    if (y < BALL_R) [y, vy] = [2 * BALL_R - y, 0 - vy * WALL_RESTITUTION];
    if (y > TANK_H - BALL_R) [y, vy] = [2 * (TANK_H - BALL_R) - y, 0 - vy * WALL_RESTITUTION];
  }
  return { x, y, vx, vy };
};
