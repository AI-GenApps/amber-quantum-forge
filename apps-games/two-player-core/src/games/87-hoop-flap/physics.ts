import {
  BALL_RADIUS,
  type Ball,
  COURT_H,
  COURT_W,
  FLOOR_BOUNCE,
  GRAVITY,
  MAX_FALL,
  SETTLE_SPEED,
  STEPS_PER_SECOND,
} from "./types";

const DT = 1 / STEPS_PER_SECOND;

/**
 * One fixed step of the ball: gravity (fall speed capped), sideways drift that turns at the side
 * walls, a ceiling that stops the climb, and the soft floor that bounces the ball back with 0.6
 * of its speed (or lets it rest when the bounce is tiny). The ball can never be lost.
 */
export const stepBall = (ball: Ball): Ball => {
  const vy = Math.min(MAX_FALL, ball.vy + GRAVITY * DT);
  let x = ball.x + ball.vx * DT;
  let y = ball.y + vy * DT;
  let vx = ball.vx;
  let nextVy = vy;
  if (x < BALL_RADIUS) {
    x = BALL_RADIUS + (BALL_RADIUS - x);
    vx = Math.abs(vx);
  } else if (x > COURT_W - BALL_RADIUS) {
    x = COURT_W - BALL_RADIUS - (x - (COURT_W - BALL_RADIUS));
    vx = -Math.abs(vx);
  }
  if (y < BALL_RADIUS) {
    y = BALL_RADIUS;
    nextVy = Math.max(0, vy);
  } else if (y > COURT_H - BALL_RADIUS) {
    y = COURT_H - BALL_RADIUS;
    const bounced = -vy * FLOOR_BOUNCE;
    nextVy = Math.abs(bounced) < SETTLE_SPEED ? 0 : bounced;
  }
  return { x, y, vx, vy: nextVy };
};
