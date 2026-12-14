import { EPS } from "./math";
import type { Body } from "./types";

/** Earliest touch of a moving circle: `t` in [0, 1] along the displacement, normal pointing at the circle. */
export interface Sweep {
  t: number;
  nx: number;
  ny: number;
}

/**
 * Circle (centre px, py; displacement dx, dy over the step) against a circle of combined radius
 * `reach` at (cx, cy). A start that already overlaps reports t = 0 only while moving deeper; the
 * discrete solver separates the rest.
 */
export const sweepCircle = (
  px: number,
  py: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  reach: number,
): Sweep | null => {
  const ox = px - cx;
  const oy = py - cy;
  const a = dx * dx + dy * dy;
  const b = ox * dx + oy * dy;
  const c = ox * ox + oy * oy - reach * reach;
  if (a < EPS || b >= 0) return null;
  if (c < 0) {
    // Already overlapping but still moving deeper: report an immediate touch so it cannot slip out.
    const len = Math.hypot(ox, oy);
    return len < EPS ? null : { t: 0, nx: ox / len, ny: oy / len };
  }
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t > 1) return null;
  const hx = ox + dx * t;
  const hy = oy + dy * t;
  const len = Math.hypot(hx, hy);
  return { t, nx: hx / len, ny: hy / len };
};

const earlier = (best: Sweep | null, candidate: Sweep | null): Sweep | null =>
  candidate && (!best || candidate.t < best.t) ? candidate : best;

/** Moving circle of radius r against the segment a-b: the two end caps plus the two offset sides. */
export const sweepSegment = (
  px: number,
  py: number,
  r: number,
  dx: number,
  dy: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): Sweep | null => {
  let best = earlier(null, sweepCircle(px, py, dx, dy, ax, ay, r));
  best = earlier(best, sweepCircle(px, py, dx, dy, bx, by, r));
  const ex = bx - ax;
  const ey = by - ay;
  const len = Math.hypot(ex, ey);
  if (len < EPS) return best;
  const ux = ex / len;
  const uy = ey / len;
  const side = (px - ax) * -uy + (py - ay) * ux;
  const sign = side >= 0 ? 1 : -1;
  const nx = 0 - uy * sign;
  const ny = ux * sign;
  const distance = Math.abs(side);
  const closing = dx * nx + dy * ny;
  if (closing >= 0) return best;
  if (distance < r) {
    // Slightly sunk into the wall (a discrete push can do that): stop it leaving through the far side.
    const along0 = (px - ax) * ux + (py - ay) * uy;
    return along0 >= 0 && along0 <= len ? earlier(best, { t: 0, nx, ny }) : best;
  }
  const t = (distance - r) / -closing;
  if (t > 1) return best;
  const along = (px + dx * t - ax) * ux + (py + dy * t - ay) * uy;
  if (along < 0 || along > len) return best;
  return earlier(best, { t, nx, ny });
};

/**
 * Sweeps a circle against an obstacle body placed at (ox, oy). The displacement is relative to the
 * obstacle, so a moving paddle is handled by subtracting its travel from the ball's.
 */
export const sweepAgainst = (
  px: number,
  py: number,
  r: number,
  dx: number,
  dy: number,
  other: Body,
  ox: number,
  oy: number,
): Sweep | null => {
  const shape = other.shape;
  if (shape.type === "circle") return sweepCircle(px, py, dx, dy, ox, oy, r + shape.r);
  if (shape.type === "segment") {
    return sweepSegment(
      px,
      py,
      r,
      dx,
      dy,
      ox + shape.ax,
      oy + shape.ay,
      ox + shape.bx,
      oy + shape.by,
    );
  }
  const left = ox - shape.hw;
  const right = ox + shape.hw;
  const top = oy - shape.hh;
  const bottom = oy + shape.hh;
  let best: Sweep | null = null;
  best = earlier(best, sweepSegment(px, py, r, dx, dy, left, top, right, top));
  best = earlier(best, sweepSegment(px, py, r, dx, dy, right, top, right, bottom));
  best = earlier(best, sweepSegment(px, py, r, dx, dy, right, bottom, left, bottom));
  return earlier(best, sweepSegment(px, py, r, dx, dy, left, bottom, left, top));
};
