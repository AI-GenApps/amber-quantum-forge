import { type Sweep, sweepSegment } from "../../kits/physics";
import type { Seat } from "../../match/seats";
import {
  BALL_RADIUS,
  BRICK_HH,
  BRICK_HW,
  CAP_BONUS,
  CAP_WIDTH,
  DT,
  MAX_ANGLE,
  MAX_SPEED,
  MIN_VERTICAL,
  PADDLE_HH,
  PADDLE_HW,
  SPEED_GAIN,
} from "./constants";
import type { Ball, Brick, RallyEvent } from "./types";

/** A paddle as the ball sees it: its centre and the seat it belongs to. */
export interface PaddleBox {
  readonly seat: Seat;
  readonly x: number;
  readonly y: number;
}

interface Hit extends Sweep {
  kind: "wall" | "brick" | "paddle";
  index: number;
}

const EDGE = 1e-4;
const MAX_BOUNCES = 6;

const sweepBox = (
  px: number,
  py: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): Sweep | null => {
  const r = BALL_RADIUS;
  const left = cx - hw;
  const right = cx + hw;
  const top = cy - hh;
  const bottom = cy + hh;
  let best: Sweep | null = null;
  for (const [ax, ay, bx, by] of [
    [left, top, right, top],
    [right, top, right, bottom],
    [right, bottom, left, bottom],
    [left, bottom, left, top],
  ] as const) {
    const hit = sweepSegment(px, py, r, dx, dy, ax, ay, bx, by);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
};

/** Cheap test: can a ball moving from (px, py) by (dx, dy) come near the box at all? */
const near = (
  px: number,
  py: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): boolean =>
  Math.min(px, px + dx) - BALL_RADIUS <= cx + hw &&
  Math.max(px, px + dx) + BALL_RADIUS >= cx - hw &&
  Math.min(py, py + dy) - BALL_RADIUS <= cy + hh &&
  Math.max(py, py + dy) + BALL_RADIUS >= cy - hh;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Keeps a bounced ball from flying (nearly) sideways forever. */
export const keepVertical = (vx: number, vy: number): { vx: number; vy: number } => {
  const speed = Math.hypot(vx, vy);
  if (Math.abs(vy) >= MIN_VERTICAL * speed) return { vx, vy };
  const sy = (vy >= 0 ? 1 : -1) * MIN_VERTICAL * speed;
  const sx = (vx >= 0 ? 1 : -1) * Math.sqrt(speed * speed - sy * sy);
  return { vx: sx, vy: sy };
};

/** What a paddle does to a ball that hit its face: the exit angle follows where it landed. */
export const paddleExit = (
  ball: { x: number; vx: number; vy: number },
  paddle: PaddleBox,
): { vx: number; vy: number } => {
  const speed = Math.hypot(ball.vx, ball.vy);
  let next = Math.min(MAX_SPEED, speed * SPEED_GAIN);
  const offset = ball.x - paddle.x;
  if (Math.abs(offset) > PADDLE_HW - CAP_WIDTH) next *= CAP_BONUS;
  const angle = clamp(offset / PADDLE_HW, -1, 1) * MAX_ANGLE;
  const up = paddle.seat === "p1" ? -1 : 1;
  return { vx: Math.sin(angle) * next, vy: up * Math.cos(angle) * next };
};

const facing = (seat: Seat, ny: number): boolean => (seat === "p1" ? ny < 0 : ny > 0);

/**
 * Moves one live ball through one fixed step with continuous collision: side walls, paddles and
 * bricks. `bricks` is a working copy that is changed in place (hits go down, 0 is broken); events
 * are pushed to `events`. The same function drives the real step and the bot's flight prediction.
 */
export const advance = (
  ball: Ball,
  bricks: Brick[],
  paddles: readonly PaddleBox[],
  events: RallyEvent[],
): Ball => {
  let { x, y, vx, vy } = ball;
  let remaining = 1;
  for (let bounce = 0; bounce < MAX_BOUNCES && remaining > 1e-6; bounce += 1) {
    const dx = vx * DT * remaining;
    const dy = vy * DT * remaining;
    let best: Hit | null = null;
    const consider = (hit: Sweep | null, kind: Hit["kind"], index: number): void => {
      if (hit && (!best || hit.t < best.t)) best = { ...hit, kind, index };
    };
    consider(sweepSegment(x, y, BALL_RADIUS, dx, dy, 0, -300, 0, 460), "wall", 0);
    consider(sweepSegment(x, y, BALL_RADIUS, dx, dy, 100, -300, 100, 460), "wall", 1);
    paddles.forEach((paddle, index) => {
      if (near(x, y, dx, dy, paddle.x, paddle.y, PADDLE_HW, PADDLE_HH)) {
        consider(sweepBox(x, y, dx, dy, paddle.x, paddle.y, PADDLE_HW, PADDLE_HH), "paddle", index);
      }
    });
    bricks.forEach((brick, index) => {
      if (brick.hits > 0 && near(x, y, dx, dy, brick.x, brick.y, BRICK_HW, BRICK_HH)) {
        consider(sweepBox(x, y, dx, dy, brick.x, brick.y, BRICK_HW, BRICK_HH), "brick", index);
      }
    });
    const hit = best as Hit | null;
    if (!hit) {
      x += dx;
      y += dy;
      break;
    }
    x += dx * hit.t + hit.nx * EDGE;
    y += dy * hit.t + hit.ny * EDGE;
    remaining *= 1 - hit.t;
    const closing = vx * hit.nx + vy * hit.ny;
    if (closing >= 0) continue;
    const paddle = hit.kind === "paddle" ? (paddles[hit.index] as PaddleBox) : null;
    if (paddle && facing(paddle.seat, hit.ny)) {
      ({ vx, vy } = paddleExit({ x, vx, vy }, paddle));
      events.push("paddle");
      continue;
    }
    vx -= 2 * closing * hit.nx;
    vy -= 2 * closing * hit.ny;
    if (hit.kind === "wall" || paddle) {
      events.push(paddle ? "paddle" : "wall");
      continue;
    }
    const brick = bricks[hit.index] as Brick;
    bricks[hit.index] = { ...brick, hits: brick.hits - 1 };
    events.push(brick.hits - 1 === 0 ? "brick" : "crack");
    ({ vx, vy } = keepVertical(vx, vy));
  }
  return { ...ball, x, y, vx, vy };
};
