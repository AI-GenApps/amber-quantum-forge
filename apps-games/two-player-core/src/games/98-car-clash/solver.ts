import { CAR_BOUNCE, CAR_INERTIA, FLOOR_BOUNCE, HULL_FRICTION } from "./constants";
import type { Surface, WorldCircle } from "./geometry";

/** A car as the solver moves it: plain mutable numbers for one step. Mass is 1. */
export interface Body {
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  w: number;
}

/** The velocity of the point at offset (rx, ry) from the centre of mass. */
const pointVelocity = (body: Body, rx: number, ry: number): { x: number; y: number } => ({
  x: body.vx - body.w * ry,
  y: body.vy + body.w * rx,
});

const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

const push = (body: Body, rx: number, ry: number, ix: number, iy: number): void => {
  body.vx += ix;
  body.vy += iy;
  body.w += cross(rx, ry, ix, iy) / CAR_INERTIA;
};

/**
 * Pushes a car circle out of a surface (the arena or the plank) and answers the contact with a
 * bounce. Wheels roll freely along the surface; hull circles scrape (friction). Returns the closing
 * speed into the surface before the answer.
 */
export const resolveStatic = (body: Body, circle: WorldCircle, surface: Surface): number => {
  const { rx, ry } = circle;
  const { nx, ny } = surface;
  const slide = 0.8 * surface.depth;
  body.x += nx * slide;
  body.y += ny * slide;
  const p = pointVelocity(body, rx, ry);
  const vn = (p.x - surface.vx) * nx + (p.y - surface.vy) * ny;
  if (vn >= 0) return 0;
  const rn = cross(rx, ry, nx, ny);
  const bounce = vn < -6 ? FLOOR_BOUNCE : 0;
  const jn = (-(1 + bounce) * vn) / (1 + (rn * rn) / CAR_INERTIA);
  push(body, rx, ry, nx * jn, ny * jn);
  if (circle.kind === "hull") {
    const tx = -ny;
    const ty = nx;
    const vt = (p.x - surface.vx) * tx + (p.y - surface.vy) * ty;
    const rt = cross(rx, ry, tx, ty);
    const jt = Math.max(
      -HULL_FRICTION * jn,
      Math.min(HULL_FRICTION * jn, -vt / (1 + (rt * rt) / CAR_INERTIA)),
    );
    push(body, rx, ry, tx * jt, ty * jt);
  }
  return -vn;
};

/**
 * Two car circles meeting: pushed apart and bounced (both cars move). Returns the speed they were
 * closing at along the contact normal (0 when apart or already separating).
 */
export const resolvePair = (
  a: Body,
  ca: WorldCircle,
  b: Body,
  cb: WorldCircle,
): { closing: number } => {
  const dx = cb.x - ca.x;
  const dy = cb.y - ca.y;
  const distance = Math.hypot(dx, dy);
  const reach = ca.r + cb.r;
  if (distance >= reach) return { closing: 0 };
  const nx = distance < 1e-9 ? 0 : dx / distance;
  const ny = distance < 1e-9 ? 1 : dy / distance;
  const half = (reach - distance) / 2;
  a.x -= nx * half;
  a.y -= ny * half;
  b.x += nx * half;
  b.y += ny * half;
  const pa = pointVelocity(a, ca.rx, ca.ry);
  const pb = pointVelocity(b, cb.rx, cb.ry);
  const vn = (pb.x - pa.x) * nx + (pb.y - pa.y) * ny;
  if (vn >= 0) return { closing: 0 };
  const rna = cross(ca.rx, ca.ry, nx, ny);
  const rnb = cross(cb.rx, cb.ry, nx, ny);
  const jn = (-(1 + CAR_BOUNCE) * vn) / (2 + (rna * rna + rnb * rnb) / CAR_INERTIA);
  push(a, ca.rx, ca.ry, -nx * jn, -ny * jn);
  push(b, cb.rx, cb.ry, nx * jn, ny * jn);
  return { closing: -vn };
};
