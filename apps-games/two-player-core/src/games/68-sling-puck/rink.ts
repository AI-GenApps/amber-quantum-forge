import type { Rng } from "@web-games/kit";
import { addBox, addCircle, addWalls, createWorld, stepWorld } from "../../kits/physics";
import {
  BAR_THICK,
  GAP_LEFT,
  GAP_RIGHT,
  HEIGHT,
  MID,
  PUCK_DAMPING,
  PUCK_RADIUS,
  PUCK_RESTITUTION,
  REST_SPEED,
  WALL_RESTITUTION,
  WIDTH,
} from "./constants";
import type { Puck } from "./types";

export interface SimOptions {
  /** Fixed step in seconds; the default is the core's own 1/60. */
  readonly dt?: number;
  readonly substeps?: number;
}

const wall = { restitution: WALL_RESTITUTION, friction: 0 } as const;

/** The rink as a world: four walls, two barrier bars with the gap between, and the pucks. */
const buildWorld = (pucks: readonly Puck[], rng: Rng, options: SimOptions) => {
  const world = createWorld({
    seed: 0,
    rng,
    restThreshold: 4,
    ...(options.dt === undefined ? {} : { dt: options.dt }),
    ...(options.substeps === undefined ? {} : { substeps: options.substeps }),
  });
  addWalls(world, 0, 0, WIDTH, HEIGHT, wall);
  const half = BAR_THICK / 2;
  addBox(world, "static", GAP_LEFT / 2, half, { ...wall, x: GAP_LEFT / 2, y: MID, label: "bar" });
  const right = (WIDTH - GAP_RIGHT) / 2;
  addBox(world, "static", right, half, { ...wall, x: GAP_RIGHT + right, y: MID, label: "bar" });
  const bodies = pucks.map((puck) =>
    addCircle(world, "dynamic", PUCK_RADIUS, {
      x: puck.x,
      y: puck.y,
      vx: puck.vx,
      vy: puck.vy,
      label: `puck-${puck.id}`,
      restitution: PUCK_RESTITUTION,
      friction: 0,
      damping: PUCK_DAMPING,
    }),
  );
  return { world, bodies };
};

export const speedOf = (puck: Pick<Puck, "vx" | "vy">): number => Math.hypot(puck.vx, puck.vy);

/** Every puck is below the rest speed. */
export const allAtRest = (pucks: readonly Puck[]): boolean =>
  pucks.every((puck) => speedOf(puck) < REST_SPEED);

/** Stops a puck that has slowed below the rest speed. */
const calm = (puck: Puck): Puck => (speedOf(puck) < REST_SPEED ? { ...puck, vx: 0, vy: 0 } : puck);

/** One fixed step of sliding. Slow pucks come to rest. */
export const stepPucks = (pucks: readonly Puck[], rng: Rng, options: SimOptions = {}): Puck[] => {
  const { world, bodies } = buildWorld(pucks, rng, options);
  stepWorld(world);
  return pucks.map((puck, i) => {
    const body = bodies[i];
    const moved = body ? { ...puck, x: body.x, y: body.y, vx: body.vx, vy: body.vy } : puck;
    return calm(moved);
  });
};

/** Every puck stopped where it is. */
export const stopAll = (pucks: readonly Puck[]): Puck[] =>
  pucks.map((puck) => ({ ...puck, vx: 0, vy: 0 }));

/**
 * Plays a slide out: the pucks as they lie when everything is at rest or `maxTicks` steps have
 * passed. Bots run it on a copy to try a flick. It builds the rink once and steps it, which gives
 * the same motion as the core's own per-step `stepPucks` (the world keeps no state between steps).
 */
export const slideOut = (
  pucks: readonly Puck[],
  rng: Rng,
  maxTicks: number,
  options: SimOptions = {},
): Puck[] => {
  const { world, bodies } = buildWorld(pucks, rng, options);
  for (let i = 0; i < maxTicks; i += 1) {
    stepWorld(world);
    let moving = false;
    for (const body of bodies) {
      if (Math.hypot(body.vx, body.vy) < REST_SPEED) {
        body.vx = 0;
        body.vy = 0;
      } else {
        moving = true;
      }
    }
    if (!moving) break;
  }
  return pucks.map((puck, i) => {
    const body = bodies[i];
    return body ? { ...puck, x: body.x, y: body.y, vx: 0, vy: 0 } : puck;
  });
};
