import {
  BIRD_RADIUS,
  BIRD_RESTITUTION,
  DT,
  HOLE,
  RINK_HEIGHT,
  RINK_WIDTH,
  SLIDE_DECEL,
  STICK_TOLERANCE,
  WALK_ACCEL,
  WALK_SPEED,
  WALL_RESTITUTION,
} from "./constants";
import type { Bird, Vec } from "./types";

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** One fixed step of a bird's own motion: walk toward the stick velocity, or slide and slow down. */
export const moveBird = (bird: Bird, world: Vec): Bird => {
  let { vx, vy } = bird;
  if (bird.held) {
    const dx = world.x * WALK_SPEED - vx;
    const dy = world.y * WALK_SPEED - vy;
    const gap = Math.hypot(dx, dy);
    const reach = WALK_ACCEL * DT;
    if (gap <= reach) {
      vx += dx;
      vy += dy;
    } else {
      vx += (dx / gap) * reach;
      vy += (dy / gap) * reach;
    }
  } else {
    const speed = Math.hypot(vx, vy);
    if (speed > STICK_TOLERANCE) {
      const slow = Math.min(speed, SLIDE_DECEL * DT);
      vx -= (vx / speed) * slow;
      vy -= (vy / speed) * slow;
    } else {
      vx = 0;
      vy = 0;
    }
  }
  return wall({ ...bird, vx, vy, x: bird.x + vx * DT, y: bird.y + vy * DT });
};

/** Solid walls: a sliding bird bounces (restitution 0.5), a walking bird just stops at the wall. */
const wall = (bird: Bird): Bird => {
  let { x, y, vx, vy } = bird;
  const low = BIRD_RADIUS;
  const bounce = (v: number): number => (bird.held ? 0 : -v * WALL_RESTITUTION);
  if (x < low) [x, vx] = [low, bounce(vx)];
  if (x > RINK_WIDTH - low) [x, vx] = [RINK_WIDTH - low, bounce(vx)];
  if (y < low) [y, vy] = [low, bounce(vy)];
  if (y > RINK_HEIGHT - low) [y, vy] = [RINK_HEIGHT - low, bounce(vy)];
  return { ...bird, x, y, vx, vy };
};

/** Equal-mass shove: separates overlapping birds and swaps normal momentum with restitution 0.8. */
export const shove = (a: Bird, b: Bird): { a: Bird; b: Bird; hit: boolean } => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const gap = Math.hypot(dx, dy);
  const reach = BIRD_RADIUS * 2;
  if (gap >= reach) return { a, b, hit: false };
  // Birds on one point cannot happen in play; the x axis keeps the maths defined.
  const nx = gap > 0 ? dx / gap : 1;
  const ny = gap > 0 ? dy / gap : 0;
  const push = (reach - gap) / 2;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  const j = closing < 0 ? (-(1 + BIRD_RESTITUTION) * closing) / 2 : 0;
  return {
    hit: true,
    a: wall({ ...a, x: a.x - nx * push, y: a.y - ny * push, vx: a.vx - j * nx, vy: a.vy - j * ny }),
    b: wall({ ...b, x: b.x + nx * push, y: b.y + ny * push, vx: b.vx + j * nx, vy: b.vy + j * ny }),
  };
};

/** True when a bird's centre is inside the hole. */
export const inHole = (p: Vec): boolean => distance(p, HOLE) < HOLE.r;
