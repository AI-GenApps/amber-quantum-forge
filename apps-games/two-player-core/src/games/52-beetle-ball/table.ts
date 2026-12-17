import type { Rng } from "@web-games/kit";
import {
  addCircle,
  addWalls,
  type Body,
  createWorld,
  stepWorld,
  type World,
} from "../../kits/physics";
import type { PerSeat, Seat } from "../../match/seats";
import {
  ACCEL_PER_TICK,
  ARENA_H,
  ARENA_W,
  BALL_BOUNCE,
  BALL_DAMPING,
  BALL_MASS,
  BALL_MAX_SPEED,
  BALL_R,
  BEETLE_BOUNCE,
  BEETLE_MASS,
  BEETLE_R,
  BEETLE_SPEED,
} from "./constants";
import type { Beetle, BeetleState, Mover, Vec } from "./types";

interface Table {
  readonly world: World;
  readonly ball: Body;
  readonly beetles: PerSeat<Body>;
}

/** The velocity a beetle should have next step: it moves toward the stick's target by at most one step's acceleration. */
export const steered = (beetle: Beetle, stick: Vec): Vec => {
  const tx = beetle.stun > 0 ? 0 : stick.x * BEETLE_SPEED;
  const ty = beetle.stun > 0 ? 0 : stick.y * BEETLE_SPEED;
  const dx = tx - beetle.vx;
  const dy = ty - beetle.vy;
  const gap = Math.hypot(dx, dy);
  if (gap <= ACCEL_PER_TICK) return { x: tx, y: ty };
  return { x: beetle.vx + (dx / gap) * ACCEL_PER_TICK, y: beetle.vy + (dy / gap) * ACCEL_PER_TICK };
};

/** The table is rebuilt every step from plain state, so the state stays plain data. */
const buildTable = (state: BeetleState, rng: Rng): Table => {
  const world = createWorld({ seed: state.tick, rng, maxSpeed: BALL_MAX_SPEED });
  addWalls(world, 0, 0, ARENA_W, ARENA_H, { restitution: 0, friction: 0 });
  const ball = addCircle(world, "dynamic", BALL_R, {
    ...state.ball,
    label: "ball",
    mass: BALL_MASS,
    restitution: BALL_BOUNCE,
    friction: 0,
    damping: BALL_DAMPING,
  });
  const beetle = (seat: Seat): Body => {
    const velocity = steered(state.beetles[seat], state.sticks[seat]);
    return addCircle(world, "dynamic", BEETLE_R, {
      x: state.beetles[seat].x,
      y: state.beetles[seat].y,
      vx: velocity.x,
      vy: velocity.y,
      label: `beetle-${seat}`,
      mass: BEETLE_MASS,
      restitution: BEETLE_BOUNCE,
      friction: 0,
    });
  };
  return { world, ball, beetles: { p1: beetle("p1"), p2: beetle("p2") } };
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Keeps a body on the arena if a squeeze between two bodies and a wall pushed it out. */
export const contain = (m: Mover, radius: number): Mover => {
  const x = clamp(m.x, radius, ARENA_W - radius);
  const y = clamp(m.y, radius, ARENA_H - radius);
  return { x, y, vx: x === m.x ? m.vx : 0, vy: y === m.y ? m.vy : 0 };
};

export interface Stepped {
  readonly ball: Mover;
  readonly beetles: PerSeat<Mover>;
}

/** One fixed step of the physics: beetles chase their sticks, everything collides. */
export const stepTable = (state: BeetleState, rng: Rng): Stepped => {
  const table = buildTable(state, rng);
  stepWorld(table.world);
  const read = (body: Body, radius: number): Mover =>
    contain({ x: body.x, y: body.y, vx: body.vx, vy: body.vy }, radius);
  return {
    ball: read(table.ball, BALL_R),
    beetles: { p1: read(table.beetles.p1, BEETLE_R), p2: read(table.beetles.p2, BEETLE_R) },
  };
};
