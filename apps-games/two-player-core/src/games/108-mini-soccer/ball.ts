import { closestOnSegment } from "../../kits/physics/math";
import {
  BALL_DECEL,
  BALL_MAX_SPEED,
  BALL_RADIUS,
  BALL_REST_SPEED,
  DT,
  KICK_BOUNCE,
  NUDGE_FROM_SPEED,
  NUDGE_SPEED,
  WALL_BOUNCE,
} from "./constants";
import { WALLS } from "./field";
import type { Mover } from "./types";

const EPS = 1e-9;

export interface Touch {
  readonly ball: Mover;
  readonly hit: boolean;
}

/**
 * The ball against a round piece at (cx, cy): pushed out, then it takes the piece's velocity with
 * a bounce. A moving player (`nudge`) strikes it with an extra push along the contact normal.
 */
export const touchPiece = (ball: Mover, piece: Mover, radius: number, nudge: boolean): Touch => {
  const dx = ball.x - piece.x;
  const dy = ball.y - piece.y;
  const reach = radius + BALL_RADIUS;
  const distance = Math.hypot(dx, dy);
  if (distance >= reach) return { ball, hit: false };
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? -1 : dy / distance;
  const pushed = { ...ball, x: piece.x + nx * reach, y: piece.y + ny * reach };
  const closing = (piece.vx - ball.vx) * nx + (piece.vy - ball.vy) * ny;
  if (closing <= 0) return { ball: pushed, hit: false };
  const gain = (1 + KICK_BOUNCE) * closing;
  const strike = nudge && Math.hypot(piece.vx, piece.vy) > NUDGE_FROM_SPEED ? NUDGE_SPEED : 0;
  return {
    ball: {
      ...pushed,
      vx: ball.vx + nx * (gain + strike),
      vy: ball.vy + ny * (gain + strike),
    },
    hit: true,
  };
};

/** The ball against the walls and nets: pushed out of each, bouncing with 70 percent of the speed. */
export const bounceWalls = (start: Mover): Touch => {
  let ball = start;
  let hit = false;
  for (const wall of WALLS) {
    const q = closestOnSegment(ball.x, ball.y, wall.ax, wall.ay, wall.bx, wall.by);
    const dx = ball.x - q.x;
    const dy = ball.y - q.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= BALL_RADIUS) continue;
    if (distance < EPS) continue;
    const nx = dx / distance;
    const ny = dy / distance;
    ball = { ...ball, x: q.x + nx * BALL_RADIUS, y: q.y + ny * BALL_RADIUS };
    const into = ball.vx * nx + ball.vy * ny;
    if (into < 0) {
      ball = {
        ...ball,
        vx: ball.vx - (1 + WALL_BOUNCE) * into * nx,
        vy: ball.vy - (1 + WALL_BOUNCE) * into * ny,
      };
      hit = true;
    }
  }
  return { ball, hit };
};

/** Rolling friction: a steady slowdown, and a stop below 2 units a second. */
export const roll = (ball: Mover): Mover => {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL_REST_SPEED) return { ...ball, vx: 0, vy: 0 };
  const next = Math.min(BALL_MAX_SPEED, Math.max(0, speed - BALL_DECEL * DT));
  return next < BALL_REST_SPEED
    ? { ...ball, vx: 0, vy: 0 }
    : { ...ball, vx: (ball.vx / speed) * next, vy: (ball.vy / speed) * next };
};
