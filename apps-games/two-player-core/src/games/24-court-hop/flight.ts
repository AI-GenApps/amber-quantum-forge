import type { Seat } from "../../match/seats";
import {
  BALL_RADIUS,
  CENTRE_ANGLE,
  CENTRE_BAND,
  CENTRE_SPEED,
  DT,
  EDGE_ANGLE,
  EDGE_SPEED,
  GRAVITY,
  JUMP_STEPS,
  NET_CLEAR,
  NET_X,
  PLAYER_X,
  RACKET_REST,
  RACKET_RISE,
  RAMP_AFTER,
  RAMP_STEP,
  REST_SPEED,
  RESTITUTION,
  SERVE_ANGLE,
  SERVE_HEIGHT,
  SERVE_OFFSET,
  SERVE_SPEED,
  SLAB_HALF_H,
  SLAB_HALF_W,
} from "./constants";
import type { Ball } from "./types";

/** Direction a ball hit by `seat` travels along x. */
export const direction = (seat: Seat): 1 | -1 => (seat === "p1" ? 1 : -1);

/** Racket head centre `air` steps after take-off (0 = on the ground). */
export const racketY = (air: number): number =>
  air <= 0 ? RACKET_REST : RACKET_REST + RACKET_RISE * Math.sin((Math.PI * air) / JUMP_STEPS);

/** Air steps at which the racket centre reaches `height`, on the way up (the peak for anything higher). */
export const airFor = (height: number): number => {
  if (height <= RACKET_REST) return 0;
  const ratio = Math.min(1, (height - RACKET_REST) / RACKET_RISE);
  return Math.round((Math.asin(ratio) * JUMP_STEPS) / Math.PI);
};

/** One fixed step of the ball: gravity, the ground bounce, no drag. Pure, shared by the bot. */
export const advanceBall = (ball: Ball): Ball => {
  const vy = ball.vy - GRAVITY * DT;
  const x = ball.x + ball.vx * DT;
  const y = ball.y + vy * DT;
  if (y >= BALL_RADIUS) return { x, y, vx: ball.vx, vy };
  const rebound = -vy * RESTITUTION;
  return { x, y: BALL_RADIUS, vx: ball.vx, vy: rebound < REST_SPEED ? 0 : rebound };
};

/** Where the ball is relative to the racket centre, from -1 (bottom of the slab) to 1 (top). */
export const contactOffset = (ballY: number, racketCentre: number): number =>
  Math.max(-1, Math.min(1, (ballY - racketCentre) / SLAB_HALF_H));

/** Velocity of a return: centre hits are fast and flat, rim hits are slow lobs. `nth` counts returns. */
export const hitVelocity = (
  offset: number,
  seat: Seat,
  nth: number,
): { vx: number; vy: number } => {
  const edge = Math.max(0, (Math.abs(offset) - CENTRE_BAND) / (1 - CENTRE_BAND));
  const ramp = 1 + RAMP_STEP * Math.max(0, nth - RAMP_AFTER);
  const speed = (CENTRE_SPEED + (EDGE_SPEED - CENTRE_SPEED) * edge) * ramp;
  const angle = ((CENTRE_ANGLE + (EDGE_ANGLE - CENTRE_ANGLE) * edge) * Math.PI) / 180;
  return { vx: direction(seat) * speed * Math.cos(angle), vy: speed * Math.sin(angle) };
};

/** True when the ball centre is inside the slab of a racket at `racketCentre` for `seat`. */
export const inSlab = (ball: Ball, seat: Seat, racketCentre: number): boolean =>
  Math.abs(ball.x - PLAYER_X[seat]) <= SLAB_HALF_W &&
  Math.abs(ball.y - racketCentre) <= SLAB_HALF_H;

/** A ball only meets a racket it is travelling toward. */
export const travelsToward = (ball: Ball, seat: Seat): boolean =>
  seat === "p1" ? ball.vx < 0 : ball.vx > 0;

/** The ball waiting at the server's racket before the serve pops it off. */
export const restingBall = (server: Seat): Ball => ({
  x: PLAYER_X[server] + direction(server) * SERVE_OFFSET,
  y: SERVE_HEIGHT,
  vx: 0,
  vy: 0,
});

/** The serve: a medium lob that clears the net. */
export const servedBall = (server: Seat): Ball => {
  const angle = (SERVE_ANGLE * Math.PI) / 180;
  const ball = restingBall(server);
  return {
    ...ball,
    vx: direction(server) * SERVE_SPEED * Math.cos(angle),
    vy: SERVE_SPEED * Math.sin(angle),
  };
};

/** Height at which a step from `from` to `to` crosses the net line, or null when it does not cross. */
export const netCrossing = (from: Ball, to: Ball): number | null => {
  if (from.x < NET_X === to.x < NET_X) return null;
  const t = (NET_X - from.x) / (to.x - from.x);
  return from.y + (to.y - from.y) * t;
};

/** True when a ball crossing the net at `height` hits the tape and drops dead. */
export const netFault = (height: number): boolean => height < NET_CLEAR;
