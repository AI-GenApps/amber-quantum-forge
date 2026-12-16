import { clamp, closestOnSegment } from "../../kits/physics/math";
import type { Seat } from "../../match/seats";
import {
  BALL_MAX_SPEED,
  BALL_MIN_SPEED,
  BALL_RADIUS,
  CENTER_X,
  CENTER_Y,
  DT,
  FLIPPER_HALF_BASE,
  FLIPPER_HALF_TIP,
  FLIPPER_LENGTH,
  FLIPPER_PIVOT_Y,
  FLIPPER_RESTITUTION,
  POST_RESTITUTION,
  POSTS,
  SERVE_OFFSET,
  SERVE_SIDE_SPEED,
  SERVE_SPEED,
  SUBSTEPS,
  TABLE_HEIGHT,
  WALL_RESTITUTION,
} from "./constants";
import { WALLS, worldFlipper } from "./table";
import type { Ball, FlipSide, PinballEvent } from "./types";

const EPS = 1e-9;

/** The row of a seat's flipper pivots; a ball further than a flipper's reach from it cannot touch one. */
const flipperRow = (seat: Seat): number =>
  seat === "p1" ? FLIPPER_PIVOT_Y : TABLE_HEIGHT - FLIPPER_PIVOT_Y;

/** How far one flipper's lift moves over a step; the ball sees the flipper sweep through it. */
export interface FlipperSweep {
  readonly seat: Seat;
  readonly side: FlipSide;
  readonly from: number;
  readonly to: number;
}

export interface Advance {
  readonly ball: Ball;
  readonly events: readonly PinballEvent[];
  /** Indices of the posts hit this step. */
  readonly posts: readonly number[];
}

interface Touch {
  readonly ball: Ball;
  readonly hit: boolean;
}

/** Pushes the ball out of a contact at (qx, qy) of radius `half` and bounces it off a surface moving at vs. */
const touch = (
  ball: Ball,
  qx: number,
  qy: number,
  half: number,
  restitution: number,
  vsx: number,
  vsy: number,
): Touch => {
  const dx = ball.x - qx;
  const dy = ball.y - qy;
  const reach = BALL_RADIUS + half;
  const distance = Math.hypot(dx, dy);
  if (distance >= reach) return { ball, hit: false };
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? -1 : dy / distance;
  const pushed = { ...ball, x: qx + nx * reach, y: qy + ny * reach };
  const rx = ball.vx - vsx;
  const ry = ball.vy - vsy;
  const closing = rx * nx + ry * ny;
  if (closing >= 0) return { ball: pushed, hit: false };
  const gain = (1 + restitution) * closing;
  return {
    ball: { ...pushed, vx: ball.vx - gain * nx, vy: ball.vy - gain * ny },
    hit: true,
  };
};

const capSpeed = (ball: Ball, max: number): Ball => {
  const speed = Math.hypot(ball.vx, ball.vy);
  return speed > max ? { ...ball, vx: (ball.vx / speed) * max, vy: (ball.vy / speed) * max } : ball;
};

/**
 * One fixed step of the ball: four substeps of movement against the walls, posts and flippers.
 * With no flippers it is the pure flight the bot reads ahead with.
 */
export const advanceBall = (start: Ball, flippers: readonly FlipperSweep[] = []): Advance => {
  let ball = start;
  const events = new Set<PinballEvent>();
  const posts = new Set<number>();
  const dt = DT / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS; i += 1) {
    ball = { ...ball, x: ball.x + ball.vx * dt, y: ball.y + ball.vy * dt };
    for (const wall of WALLS) {
      const q = closestOnSegment(ball.x, ball.y, wall.ax, wall.ay, wall.bx, wall.by);
      const result = touch(ball, q.x, q.y, 0, WALL_RESTITUTION, 0, 0);
      ball = result.ball;
      if (result.hit) events.add("wall");
    }
    POSTS.forEach((post, index) => {
      const result = touch(ball, post.x, post.y, post.r, POST_RESTITUTION, 0, 0);
      ball = result.ball;
      if (result.hit) {
        events.add("post");
        posts.add(index);
      }
    });
    for (const flipper of flippers) {
      if (Math.abs(ball.y - flipperRow(flipper.seat)) > FLIPPER_LENGTH + BALL_RADIUS + 4) continue;
      const a = flipper.from + ((flipper.to - flipper.from) * i) / SUBSTEPS;
      const b = flipper.from + ((flipper.to - flipper.from) * (i + 1)) / SUBSTEPS;
      const before = worldFlipper(flipper.seat, flipper.side, a);
      const seg = worldFlipper(flipper.seat, flipper.side, b);
      const q = closestOnSegment(ball.x, ball.y, seg.px, seg.py, seg.tx, seg.ty);
      const length = Math.hypot(seg.tx - seg.px, seg.ty - seg.py);
      const along = clamp(Math.hypot(q.x - seg.px, q.y - seg.py) / length, 0, 1);
      const half = FLIPPER_HALF_BASE + (FLIPPER_HALF_TIP - FLIPPER_HALF_BASE) * along;
      const vsx = ((seg.tx - seg.px) * along - (before.tx - before.px) * along) / dt;
      const vsy = ((seg.ty - seg.py) * along - (before.ty - before.py) * along) / dt;
      const result = touch(ball, q.x, q.y, half, FLIPPER_RESTITUTION, vsx, vsy);
      ball = result.ball;
      if (result.hit) events.add("flipper");
    }
    ball = capSpeed(ball, BALL_MAX_SPEED);
  }
  return { ball, events: [...events], posts: [...posts] };
};

/** A ball that crawls is nudged along its heading (toward the middle when it stopped dead). */
export const keepMoving = (ball: Ball): Ball => {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed >= BALL_MIN_SPEED) return ball;
  if (speed < EPS) {
    const toward = ball.y < CENTER_Y ? 1 : -1;
    return { ...ball, vx: 0, vy: BALL_MIN_SPEED * toward };
  }
  const scale = BALL_MIN_SPEED / speed;
  return { ...ball, vx: ball.vx * scale, vy: ball.vy * scale };
};

/** Where the ball waits for a serve toward `seat` (sideways in -1..1), and the velocity it leaves with. */
export const serveSpot = (seat: Seat, sideways: number): { ball: Ball; vx: number; vy: number } => {
  const toward = seat === "p1" ? 1 : -1;
  const vx = sideways * SERVE_SIDE_SPEED;
  const vy = toward * Math.sqrt(SERVE_SPEED * SERVE_SPEED - vx * vx);
  return {
    ball: { x: CENTER_X + sideways * 6, y: CENTER_Y + toward * SERVE_OFFSET, vx: 0, vy: 0 },
    vx,
    vy,
  };
};
