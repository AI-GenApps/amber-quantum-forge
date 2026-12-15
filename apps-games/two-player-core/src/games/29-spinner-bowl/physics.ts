import {
  BOWL_RADIUS,
  DT,
  FRICTION,
  MIN_RADIUS,
  RESTITUTION,
  SLOPE_AT_RIM,
  SPEED_CAP,
  SPINNER_RADIUS,
  SQUEEZE_START,
  SQUEEZE_TICKS,
  STEER_ACCEL,
  STICK_TOLERANCE,
} from "./constants";
import type { Spinner, Vec } from "./types";

/** The bowl radius after `tick` steps: constant, then a linear squeeze down to the minimum. */
export const radiusAt = (tick: number): number => {
  const squeezed = Math.min(1, Math.max(0, (tick - SQUEEZE_START) / SQUEEZE_TICKS));
  return BOWL_RADIUS - (BOWL_RADIUS - MIN_RADIUS) * squeezed;
};

export const lengthOf = (v: Vec): number => Math.hypot(v.x, v.y);

/** Distance of a spinner's centre from the bowl centre. */
export const fromCentre = (s: Vec): number => Math.hypot(s.x, s.y);

/** One fixed step of one spinner: steering, bowl slope, friction when the stick is free, speed cap. */
export const steerStep = (s: Spinner, world: Vec): Spinner => {
  let vx = s.vx;
  let vy = s.vy;
  if (lengthOf(world) <= STICK_TOLERANCE) {
    const speed = Math.hypot(vx, vy);
    const slow = Math.min(speed, FRICTION * DT);
    if (speed > 0) {
      vx -= (vx / speed) * slow;
      vy -= (vy / speed) * slow;
    }
  }
  const pull = SLOPE_AT_RIM / BOWL_RADIUS;
  vx += (world.x * STEER_ACCEL - s.x * pull) * DT;
  vy += (world.y * STEER_ACCEL - s.y * pull) * DT;
  const speed = Math.hypot(vx, vy);
  if (speed > SPEED_CAP) {
    vx = (vx / speed) * SPEED_CAP;
    vy = (vy / speed) * SPEED_CAP;
  }
  return { ...s, vx, vy, x: s.x + vx * DT, y: s.y + vy * DT };
};

/** Equal-mass bump: separates overlapping spinners and swaps normal momentum with restitution. */
export const bump = (a: Spinner, b: Spinner): { a: Spinner; b: Spinner; hit: boolean } => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const gap = Math.hypot(dx, dy);
  const reach = SPINNER_RADIUS * 2;
  if (gap >= reach) return { a, b, hit: false };
  // Spinners starting on one point cannot happen in play; pick the x axis so the maths stays defined.
  const nx = gap > 0 ? dx / gap : 1;
  const ny = gap > 0 ? dy / gap : 0;
  const push = (reach - gap) / 2;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  const j = closing < 0 ? (-(1 + RESTITUTION) * closing) / 2 : 0;
  return {
    hit: true,
    a: { ...a, x: a.x - nx * push, y: a.y - ny * push, vx: a.vx - j * nx, vy: a.vy - j * ny },
    b: { ...b, x: b.x + nx * push, y: b.y + ny * push, vx: b.vx + j * nx, vy: b.vy + j * ny },
  };
};
