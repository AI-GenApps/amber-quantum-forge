import { type Body, contactBetween, type Shape } from "../../kits/physics";
import { ACCEL_PER_TICK, HOLD_SPEED, RUNNER_R, SPEED, TOUCH_R, YARD_H, YARD_W } from "./constants";
import type { Mover, Obstacle, Vec } from "./types";

const staticBody = (shape: Shape, x: number, y: number): Body => ({
  id: 0,
  label: "",
  type: "static",
  shape,
  x,
  y,
  vx: 0,
  vy: 0,
  invMass: 0,
  restitution: 0,
  friction: 0,
  damping: 0,
  sensor: false,
  group: 1,
  mask: 1,
});

const obstacleBodies = new WeakMap<readonly Obstacle[], readonly Body[]>();

/** Kit bodies for a yard's obstacles, built once per layout. */
const bodiesOf = (obstacles: readonly Obstacle[]): readonly Body[] => {
  let bodies = obstacleBodies.get(obstacles);
  if (bodies === undefined) {
    bodies = obstacles.map((o) =>
      staticBody(
        o.kind === "bush"
          ? { type: "circle", r: o.size }
          : { type: "aabb", hw: o.size, hh: o.size },
        o.x,
        o.y,
      ),
    );
    obstacleBodies.set(obstacles, bodies);
  }
  return bodies;
};

/** One scratch body for the moving runner; the helpers below are synchronous, so sharing is safe. */
const scratch = staticBody({ type: "circle", r: RUNNER_R }, 0, 0);

/** Pushes a runner out of the walls and the obstacles and drops the velocity that points into them. */
export const resolveWorld = (m: Mover, obstacles: readonly Obstacle[]): Mover => {
  let { x, y, vx, vy } = m;
  const bodies = bodiesOf(obstacles);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i] as Body;
      const reach = (obstacles[i] as Obstacle).size * 1.5 + RUNNER_R;
      if (Math.abs(x - body.x) > reach || Math.abs(y - body.y) > reach) continue;
      scratch.x = x;
      scratch.y = y;
      const contact = contactBetween(scratch, body);
      if (contact === null) continue;
      x -= contact.nx * contact.depth;
      y -= contact.ny * contact.depth;
      const into = vx * contact.nx + vy * contact.ny;
      if (into > 0) {
        vx -= into * contact.nx;
        vy -= into * contact.ny;
      }
    }
  }
  const cx = Math.min(YARD_W - RUNNER_R, Math.max(RUNNER_R, x));
  const cy = Math.min(YARD_H - RUNNER_R, Math.max(RUNNER_R, y));
  if (cx !== x) vx = 0;
  if (cy !== y) vy = 0;
  return { x: cx, y: cy, vx, vy };
};

const towards = (value: number, target: number, step: number): number =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

/**
 * Moves a runner for `ticks` steps (1 in the game; the bot looks ahead in bigger bites): the
 * velocity follows the stick's target quickly, then the runner is pushed out of walls and obstacles.
 */
export const moveRunner = (
  m: Mover,
  stick: Vec,
  holding: boolean,
  obstacles: readonly Obstacle[],
  ticks = 1,
): Mover => {
  const length = Math.hypot(stick.x, stick.y);
  const scale = length > 1 ? 1 / length : 1;
  const top = holding ? HOLD_SPEED : SPEED;
  const step = ACCEL_PER_TICK * ticks;
  const vx = towards(m.vx, stick.x * scale * top, step);
  const vy = towards(m.vy, stick.y * scale * top, step);
  return resolveWorld(
    { x: m.x + (vx * ticks) / 60, y: m.y + (vy * ticks) / 60, vx, vy },
    obstacles,
  );
};

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Pushes two overlapping runners apart, half each. */
export const separate = (a: Mover, b: Mover): [Mover, Mover] => {
  const d = distance(a, b);
  const min = 2 * RUNNER_R;
  if (d >= min) return [a, b];
  const nx = d === 0 ? 0 : (b.x - a.x) / d;
  const ny = d === 0 ? 1 : (b.y - a.y) / d;
  const push = (min - d) / 2;
  return [
    { ...a, x: a.x - nx * push, y: a.y - ny * push },
    { ...b, x: b.x + nx * push, y: b.y + ny * push },
  ];
};

export const touching = (a: Vec, b: Vec): boolean => distance(a, b) < TOUCH_R;
