import {
  ARENA_CORNER,
  ARENA_HEIGHT,
  ARENA_LENGTH,
  HEAD_RADIUS,
  HULL_RADIUS,
  PLANK_HALF,
  PLANK_PIVOT_X,
  PLANK_PIVOT_Y,
  PLANK_RADIUS,
  WHEEL_RADIUS,
} from "./constants";

export type CircleKind = "wheel" | "hull" | "head";

/** A collision circle in the car's own frame, facing right and upright. */
export interface LocalCircle {
  readonly lx: number;
  readonly ly: number;
  readonly r: number;
  readonly kind: CircleKind;
}

export const CAR_CIRCLES: readonly LocalCircle[] = [
  { lx: -5, ly: -2.5, r: WHEEL_RADIUS, kind: "wheel" },
  { lx: 5, ly: -2.5, r: WHEEL_RADIUS, kind: "wheel" },
  { lx: -6, ly: 0.3, r: HULL_RADIUS, kind: "hull" },
  { lx: 0, ly: 0.8, r: HULL_RADIUS, kind: "hull" },
  { lx: 6, ly: 0.3, r: HULL_RADIUS, kind: "hull" },
  { lx: 0, ly: 6.5, r: HEAD_RADIUS, kind: "head" },
];

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly a: number;
  readonly facing: 1 | -1;
}

export interface WorldCircle {
  readonly x: number;
  readonly y: number;
  /** The offset from the car's centre of mass. */
  readonly rx: number;
  readonly ry: number;
  readonly r: number;
  readonly kind: CircleKind;
}

/** Where a local point of a car is in the world. A car facing left is mirrored along its own x. */
export const localToWorld = (pose: Pose, lx: number, ly: number): { rx: number; ry: number } => {
  const cos = Math.cos(pose.a);
  const sin = Math.sin(pose.a);
  const fx = pose.facing * lx;
  return { rx: fx * cos - ly * sin, ry: fx * sin + ly * cos };
};

export const circlesOf = (pose: Pose): WorldCircle[] =>
  CAR_CIRCLES.map((circle) => {
    const { rx, ry } = localToWorld(pose, circle.lx, circle.ly);
    return { x: pose.x + rx, y: pose.y + ry, rx, ry, r: circle.r, kind: circle.kind };
  });

/** The head circle's centre. */
export const headOf = (pose: Pose): { x: number; y: number } => {
  const head = CAR_CIRCLES[5] as LocalCircle;
  const { rx, ry } = localToWorld(pose, head.lx, head.ly);
  return { x: pose.x + rx, y: pose.y + ry };
};

/** The car's heading: where driving pushes it. */
export const headingOf = (pose: Pose): { x: number; y: number } => ({
  x: pose.facing * Math.cos(pose.a),
  y: pose.facing * Math.sin(pose.a),
});

export interface Surface {
  /** Depth the circle sinks into the surface (positive when touching or inside). */
  readonly depth: number;
  /** Unit normal pointing from the surface toward the circle. */
  readonly nx: number;
  readonly ny: number;
  /** The surface's own velocity at the contact point (the rocking plank), else zero. */
  readonly vx: number;
  readonly vy: number;
  readonly plank: boolean;
  /** For the plank: the signed distance of the contact from the pivot along it. */
  readonly arm: number;
}

const CORE_X = ARENA_LENGTH / 2 - ARENA_CORNER;
const CORE_Y = ARENA_HEIGHT / 2 - ARENA_CORNER;

/** The pill-shaped arena as seen from inside: how far a circle sinks into its edge, and the push-back normal. */
export const arenaContact = (x: number, y: number, r: number): Surface | null => {
  const dx = x - ARENA_LENGTH / 2;
  const dy = y - ARENA_HEIGHT / 2;
  const qx = Math.abs(dx) - CORE_X;
  const qy = Math.abs(dy) - CORE_Y;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const outer = Math.hypot(ox, oy);
  const d = outer + Math.min(Math.max(qx, qy), 0) - ARENA_CORNER;
  const depth = d + r;
  if (depth < 0) return null;
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  let gx: number;
  let gy: number;
  if (outer > 0) {
    gx = (sx * ox) / outer;
    gy = (sy * oy) / outer;
  } else if (qx > qy) {
    gx = sx;
    gy = 0;
  } else {
    gx = 0;
    gy = sy;
  }
  return { depth, nx: -gx, ny: -gy, vx: 0, vy: 0, plank: false, arm: 0 };
};

/** The seesaw plank at `angle` turning at `spin`, against a circle. */
export const plankContact = (
  angle: number,
  spin: number,
  x: number,
  y: number,
  r: number,
): Surface | null => {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const along = Math.max(
    -PLANK_HALF,
    Math.min(PLANK_HALF, (x - PLANK_PIVOT_X) * ux + (y - PLANK_PIVOT_Y) * uy),
  );
  const qx = PLANK_PIVOT_X + ux * along;
  const qy = PLANK_PIVOT_Y + uy * along;
  const dx = x - qx;
  const dy = y - qy;
  const distance = Math.hypot(dx, dy);
  const reach = r + PLANK_RADIUS;
  if (distance >= reach) return null;
  const nx = distance < 1e-9 ? -uy : dx / distance;
  const ny = distance < 1e-9 ? ux : dy / distance;
  return {
    depth: reach - distance,
    nx,
    ny,
    vx: -spin * (qy - PLANK_PIVOT_Y),
    vy: spin * (qx - PLANK_PIVOT_X),
    plank: true,
    arm: along,
  };
};
