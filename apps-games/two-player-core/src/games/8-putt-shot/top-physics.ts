import { BALL_RADIUS, norm, SUBSTEP_SECONDS } from "./constants";
import type { Flags, SubEnd } from "./side-physics";
import { inSand } from "./top-course";
import type { Ball, TopCourse, TopPhysics } from "./types";

// Module-level copies of imports used in hot loops: test runners rewrite imports as property reads,
// which are slow when read millions of times a second.
const RADIUS = BALL_RADIUS;
const DT = SUBSTEP_SECONDS;
const len = norm;
const sandAt = inSand;

const bounceOff = (b: Ball, nx: number, ny: number, restitution: number): void => {
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  b.vx -= (1 + restitution) * vn * nx;
  b.vy -= (1 + restitution) * vn * ny;
};

/** Pushes the ball out of a segment fattened by `reach` and bounces it. */
const collideSegment = (
  b: Ball,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  reach: number,
  restitution: number,
): void => {
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy;
  const t = Math.min(1, Math.max(0, ((b.x - ax) * dx + (b.y - ay) * dy) / length2));
  const qx = ax + t * dx;
  const qy = ay + t * dy;
  const gx = b.x - qx;
  const gy = b.y - qy;
  const gap2 = gx * gx + gy * gy;
  if (gap2 >= reach * reach) return;
  const gap = Math.sqrt(gap2);
  const nx = gap > 1e-9 ? gx / gap : -dy / Math.sqrt(length2);
  const ny = gap > 1e-9 ? gy / gap : dx / Math.sqrt(length2);
  b.x = qx + nx * reach;
  b.y = qy + ny * reach;
  bounceOff(b, nx, ny, restitution);
};

/** Resolves every overlap of the ball with walls, bumpers and the gate (at `gate` x, if any). */
export const resolveTop = (p: TopPhysics, c: TopCourse, b: Ball, gate: number | null): void => {
  for (const w of c.walls) {
    collideSegment(b, w.a.x, w.a.y, w.b.x, w.b.y, RADIUS, p.wallRestitution);
  }
  for (const bump of c.bumpers) {
    const gx = b.x - bump.x;
    const gy = b.y - bump.y;
    const reach = bump.r + RADIUS;
    if (gx * gx + gy * gy >= reach * reach) continue;
    const dist = len(gx, gy);
    const nx = dist > 1e-9 ? (b.x - bump.x) / dist : 0;
    const ny = dist > 1e-9 ? (b.y - bump.y) / dist : -1;
    b.x = bump.x + nx * reach;
    b.y = bump.y + ny * reach;
    bounceOff(b, nx, ny, p.bumperRestitution);
  }
  if (c.gate !== null && gate !== null) {
    const g = c.gate;
    collideSegment(
      b,
      gate - g.halfWidth,
      g.y,
      gate + g.halfWidth,
      g.y,
      RADIUS + g.thickness / 2,
      p.wallRestitution,
    );
  }
};

/** One substep of the top-plane ball: friction, move, collide, then the hole and rest. */
export const topSubstep = (
  p: TopPhysics,
  c: TopCourse,
  b: Ball,
  gate: number | null,
  flags: Flags,
): SubEnd => {
  const before = len(b.vx, b.vy);
  if (before > 0) {
    const decel = p.friction * (sandAt(c, b.x, b.y) ? p.sandFactor : 1);
    const k = Math.max(0, before - decel * DT) / before;
    b.vx *= k;
    b.vy *= k;
  }
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  resolveTop(p, c, b, gate);
  const speed = len(b.vx, b.vy);
  if (len(b.x - c.hole.x, b.y - c.hole.y) < p.holeRadius) {
    if (speed <= p.holeSpeed) return "holed";
    flags.lip = true;
  }
  if (speed < p.restSpeed) {
    b.vx = 0;
    b.vy = 0;
    return "rest";
  }
  return null;
};
