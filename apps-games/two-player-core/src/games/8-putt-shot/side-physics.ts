import { BALL_RADIUS, KINK, MOUTH_REACH, norm, REST_BOUNCE, SUBSTEP_SECONDS } from "./constants";
import { groundAt, slopeAt } from "./side-course";
import type { Ball, SideCourse, SidePhysics } from "./types";

// Module-level copies of the imports the hot loops use. Test runners rewrite imports as property
// reads, which are slow when read millions of times a second.
const RADIUS = BALL_RADIUS;
const DT = SUBSTEP_SECONDS;
const MOUTH = MOUTH_REACH;
const SETTLE = REST_BOUNCE;
const len = norm;
const ground = groundAt;
const slopeOf = slopeAt;

/** What ended a substep: the ball dropped in the cup, left the course, or came to rest. */
export type SubEnd = "holed" | "out" | "rest" | null;

/** Set when the ball passes over the cup too fast to drop. */
export interface Flags {
  lip: boolean;
}

/** A ground drop of more than this between two substeps launches a rolling ball off the edge. */
const CLIFF = 0.3;

/** Ballistic flight; on touching the ground the ball bounces, or settles into a roll. */
const fly = (p: SidePhysics, c: SideCourse, b: Ball): void => {
  b.vy += p.gravity * DT;
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  if (b.x < 0 || b.x > c.width) return;
  const surface = ground(c, b.x) - RADIUS;
  if (b.y < surface) return;
  b.y = surface;
  const slope = slopeOf(c, b.x);
  const length = len(slope, 1);
  const nx = slope / length;
  const ny = -1 / length;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  const tx = b.vx - vn * nx;
  const ty = b.vy - vn * ny;
  const bounce = -p.restitution * vn;
  if (bounce < SETTLE) {
    b.grounded = true;
    b.vx = tx;
    b.vy = ty;
  } else {
    b.vx = tx + bounce * nx;
    b.vy = ty + bounce * ny;
  }
};

/** Rolling along the ground: gravity along the slope, constant rolling deceleration. */
const roll = (p: SidePhysics, c: SideCourse, b: Ball): void => {
  const slope = slopeOf(c, b.x);
  const length = len(1, slope);
  const tx = 1 / length;
  const ty = slope / length;
  const pull = p.gravity * ty;
  let speed = b.vx * tx + b.vy * ty;
  if (Math.abs(speed) < 1e-9) {
    speed = Math.abs(pull) <= p.friction ? 0 : (pull - Math.sign(pull) * p.friction) * DT;
  } else {
    const next = speed + (pull - Math.sign(speed) * p.friction) * DT;
    speed = speed * next < 0 && Math.abs(pull) <= p.friction ? 0 : next;
  }
  const x = b.x + speed * tx * DT;
  const flatAhead = Math.atan(slopeOf(c, x));
  if (Math.abs(flatAhead - Math.atan(slope)) > KINK) {
    // A sharp corner: the ball hops instead of following the ground.
    b.grounded = false;
    b.vx = speed * tx;
    b.vy = speed * ty;
    return;
  }
  const ballistic = b.y + speed * ty * DT;
  const follow = ground(c, x) - RADIUS;
  b.x = x;
  if (follow - ballistic > CLIFF) {
    b.grounded = false;
    b.y = ballistic;
    b.vx = speed * tx;
    b.vy = speed * ty;
    return;
  }
  const length2 = len(1, slopeOf(c, x));
  b.y = follow;
  b.vx = speed / length2;
  b.vy = (speed * slopeOf(c, x)) / length2;
};

const atRest = (p: SidePhysics, c: SideCourse, b: Ball): boolean => {
  if (!b.grounded || len(b.vx, b.vy) >= p.restSpeed) return false;
  const slope = slopeOf(c, b.x);
  return Math.abs((p.gravity * slope) / len(1, slope)) <= p.friction;
};

/** One substep of the side-plane ball: move, then the cup, then rest. */
export const sideSubstep = (p: SidePhysics, c: SideCourse, b: Ball, flags: Flags): SubEnd => {
  if (b.grounded) roll(p, c, b);
  else fly(p, c, b);
  if (b.x < 0 || b.x > c.width) return "out";
  const mouth = Math.abs(b.x - c.cup) <= p.cupReach && b.y + RADIUS >= ground(c, c.cup) - MOUTH;
  if (mouth) {
    if (len(b.vx, b.vy) <= p.cupSpeed) return "holed";
    flags.lip = true;
  }
  if (atRest(p, c, b)) {
    b.vx = 0;
    b.vy = 0;
    return "rest";
  }
  return null;
};
