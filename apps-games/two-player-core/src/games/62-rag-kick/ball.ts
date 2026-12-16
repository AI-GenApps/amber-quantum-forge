import type { Rng } from "@web-games/kit";
import { addCircle, addSegment, createWorld, stepWorld } from "../../kits/physics";
import {
  BALL_BOUNCE,
  BALL_GRAVITY,
  BALL_R,
  FIELD_H,
  FIELD_W,
  ROLL_DECEL,
  WALL_H,
} from "./constants";
import type { Mover } from "./types";

const wall = { restitution: BALL_BOUNCE, friction: 0 } as const;

/**
 * One fixed step of the ball with the physics kit: gravity, the ground, a ceiling and the two low
 * walls (their top is the scoring height less the ball's radius, so a ball centre at the scoring
 * height or above clears them). The ball rolls to a stop on the ground. Positions are x along the
 * field and y up, so gravity is negative.
 */
export const stepBall = (ball: Mover, rng: Rng): Mover => {
  const world = createWorld({ seed: 0, rng, gravityY: -BALL_GRAVITY });
  addSegment(world, -30, 0, FIELD_W + 30, 0, { ...wall, label: "ground" });
  addSegment(world, -30, FIELD_H, FIELD_W + 30, FIELD_H, { ...wall, label: "ceiling" });
  addSegment(world, 0, 0, 0, WALL_H - BALL_R, { ...wall, label: "wall-left" });
  addSegment(world, FIELD_W, 0, FIELD_W, WALL_H - BALL_R, { ...wall, label: "wall-right" });
  const body = addCircle(world, "dynamic", BALL_R, { ...ball, ...wall, label: "ball" });
  stepWorld(world);
  let { vx } = body;
  if (body.y <= BALL_R + 0.05 && Math.abs(body.vy) < 2) {
    const slowed = Math.abs(vx) - ROLL_DECEL * world.dt;
    vx = slowed <= 0 ? 0 : Math.sign(vx) * slowed;
  }
  return { x: body.x, y: Math.max(BALL_R, body.y), vx, vy: body.vy };
};

/** Where a ball lies on the field after `steps` of flight, from the kit: `path[k]` is after k steps. */
export const flightPath = (ball: Mover, steps: number, rng: Rng): Mover[] => {
  const path = [ball];
  for (let i = 0; i < steps; i += 1) path.push(stepBall(path[i] as Mover, rng));
  return path;
};
