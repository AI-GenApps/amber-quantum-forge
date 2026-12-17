import type { Rng } from "@web-games/kit";
import { addCircle, addWalls, createWorld, getBody, stepWorld } from "../../kits/physics";
import {
  BALL_R,
  BALL_RESTITUTION,
  CUSHION_SOFTEN,
  DECEL,
  POCKETS,
  REST_SPEED,
  TABLE_H,
  TABLE_W,
} from "./constants";
import type { Ball } from "./types";

export interface SimOptions {
  /** Fixed step in seconds; the default is the core's own 1/60. */
  readonly dt?: number;
  readonly substeps?: number;
}

/** What one step saw, in the order it happened. Ball ids; 0 is the cue ball. */
export type TableEvent =
  | { readonly kind: "contact"; readonly a: number; readonly b: number }
  | { readonly kind: "cushion"; readonly ball: number }
  | { readonly kind: "pot"; readonly ball: number };

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

export const speedOf = (ball: Pick<Ball, "vx" | "vy">): number => Math.hypot(ball.vx, ball.vy);

/** Every ball on the table is below the rest speed. */
export const allAtRest = (balls: readonly Ball[]): boolean =>
  balls.every((ball) => ball.potted || speedOf(ball) < REST_SPEED);

const idOfLabel = (label: string): number => Number(label.slice(5));

/** The pocket whose circle the segment from (x0, y0) to (x1, y1) passes through, if any. */
const pocketOn = (x0: number, y0: number, x1: number, y1: number): boolean => {
  for (const pocket of POCKETS) {
    const ex = x1 - x0;
    const ey = y1 - y0;
    const len2 = ex * ex + ey * ey;
    const t = len2 === 0 ? 0 : clamp(((pocket.x - x0) * ex + (pocket.y - y0) * ey) / len2, 0, 1);
    if (Math.hypot(x0 + ex * t - pocket.x, y0 + ey * t - pocket.y) < pocket.r) return true;
  }
  return false;
};

/**
 * One fixed step of rolling: collisions by the physics kit, cushions softened, a constant rolling
 * deceleration, balls that cross a pocket removed. Slow balls come to rest.
 */
export const stepBalls = (
  balls: readonly Ball[],
  rng: Rng,
  options: SimOptions = {},
): { balls: Ball[]; events: TableEvent[] } => {
  const world = createWorld({
    seed: 0,
    rng,
    restThreshold: 1,
    ...(options.dt === undefined ? {} : { dt: options.dt }),
    ...(options.substeps === undefined ? {} : { substeps: options.substeps }),
  });
  addWalls(world, 0, 0, TABLE_W, TABLE_H, { restitution: CUSHION_SOFTEN, friction: 0 });
  const bodies = balls.map((ball) =>
    ball.potted
      ? null
      : addCircle(world, "dynamic", BALL_R, {
          x: ball.x,
          y: ball.y,
          vx: ball.vx,
          vy: ball.vy,
          label: `ball-${ball.id}`,
          restitution: BALL_RESTITUTION,
          friction: 0,
        }),
  );
  stepWorld(world);
  const events: TableEvent[] = [];
  const soften: { id: number; nx: number; ny: number }[] = [];
  for (const hit of world.events) {
    if (hit.kind !== "hit") continue;
    // walls are added first, so a wall is always `a` and its normal points at the ball
    const a = getBody(world, hit.a);
    const b = getBody(world, hit.b);
    if (a.label.startsWith("wall")) {
      events.push({ kind: "cushion", ball: idOfLabel(b.label) });
      soften.push({ id: b.id, nx: hit.nx, ny: hit.ny });
    } else {
      events.push({ kind: "contact", a: idOfLabel(a.label), b: idOfLabel(b.label) });
    }
  }
  for (const s of soften) {
    const body = getBody(world, s.id);
    const away = body.vx * s.nx + body.vy * s.ny;
    if (away <= 0) continue;
    body.vx += (CUSHION_SOFTEN - 1) * away * s.nx;
    body.vy += (CUSHION_SOFTEN - 1) * away * s.ny;
  }
  const next = balls.map((ball, i): Ball => {
    const body = bodies[i];
    if (!body) return ball;
    const x = clamp(body.x, BALL_R, TABLE_W - BALL_R);
    const y = clamp(body.y, BALL_R, TABLE_H - BALL_R);
    if (pocketOn(ball.x, ball.y, x, y)) {
      events.push({ kind: "pot", ball: ball.id });
      return { id: ball.id, x, y, vx: 0, vy: 0, potted: true };
    }
    const speed = Math.hypot(body.vx, body.vy);
    const slowed = speed - DECEL * world.dt;
    if (slowed < REST_SPEED) return { id: ball.id, x, y, vx: 0, vy: 0, potted: false };
    const k = slowed / speed;
    return { id: ball.id, x, y, vx: body.vx * k, vy: body.vy * k, potted: false };
  });
  return { balls: next, events };
};

/** Every ball stopped where it is. */
export const stopAll = (balls: readonly Ball[]): Ball[] =>
  balls.map((ball) => ({ ...ball, vx: 0, vy: 0 }));

/** Whether a cue ball centred at (x, y) fits on the table clear of every other ball and pocket. */
export const isFreeSpot = (balls: readonly Ball[], x: number, y: number, cueId = 0): boolean => {
  if (!(x >= BALL_R && x <= TABLE_W - BALL_R && y >= BALL_R && y <= TABLE_H - BALL_R)) return false;
  if (POCKETS.some((p) => Math.hypot(x - p.x, y - p.y) < p.r + 0.5)) return false;
  return balls.every(
    (ball) => ball.id === cueId || ball.potted || Math.hypot(x - ball.x, y - ball.y) >= 2 * BALL_R,
  );
};

/** The free spot nearest to (x, y), found on rings round it; the spot itself when it is free. */
export const nearestFreeSpot = (
  balls: readonly Ball[],
  x: number,
  y: number,
): { x: number; y: number } => {
  if (isFreeSpot(balls, x, y)) return { x, y };
  for (let ring = 1; ring <= 60; ring += 1) {
    for (let k = 0; k < 16; k += 1) {
      const angle = (k / 16) * 2 * Math.PI;
      const px = x + Math.cos(angle) * ring * 1.5;
      const py = y + Math.sin(angle) * ring * 1.5;
      if (isFreeSpot(balls, px, py)) return { x: px, y: py };
    }
  }
  return { x, y };
};

/** Where a straight line from (x, y) along a unit direction first stops a cue ball: a ball or a cushion. */
export const rayHit = (
  balls: readonly Ball[],
  x: number,
  y: number,
  ux: number,
  uy: number,
): { distance: number; ball: number | null } => {
  let best = Number.POSITIVE_INFINITY;
  let ball: number | null = null;
  const wall = (low: number, high: number, p: number, u: number): number => {
    if (u > 0) return (high - p) / u;
    if (u < 0) return (low - p) / u;
    return Number.POSITIVE_INFINITY;
  };
  best = Math.min(wall(BALL_R, TABLE_W - BALL_R, x, ux), wall(BALL_R, TABLE_H - BALL_R, y, uy));
  for (const other of balls) {
    if (other.id === 0 || other.potted) continue;
    const ox = other.x - x;
    const oy = other.y - y;
    const along = ox * ux + oy * uy;
    if (along <= 0) continue;
    const side2 = ox * ox + oy * oy - along * along;
    const reach2 = 4 * BALL_R * BALL_R - side2;
    if (reach2 < 0) continue;
    const hit = along - Math.sqrt(reach2);
    if (hit < best) {
      best = hit;
      ball = other.id;
    }
  }
  return { distance: Math.max(0, best), ball };
};
