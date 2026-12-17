import type { Rng } from "@web-games/kit";
import { addCircle, addSegment, createWorld, stepWorld } from "../../kits/physics";
import {
  BALL_R,
  DRAG,
  RIM_LEFT,
  RIM_R,
  RIM_RIGHT,
  RIM_Y,
  SINK,
  TANK_H,
  TANK_W,
  WALL_RESTITUTION,
} from "./constants";
import type { Mover } from "./types";

export interface Moved {
  readonly ball: Mover;
  /** True when the ball bounced off a wall or a rim end this step. */
  readonly bounced: boolean;
}

/**
 * One fixed step of one tank: the ball sinks, the water drags it toward the current, and it bounces
 * off the four walls and the two rim ends. The world is rebuilt every step, so state stays plain data.
 * `current` is the sideways drift of the water in units per second.
 */
export const stepTank = (ball: Mover, current: number, tick: number, rng: Rng): Moved => {
  const world = createWorld({
    seed: tick,
    rng,
    gravityX: DRAG * current,
    gravityY: SINK,
    restThreshold: 3,
  });
  const wall = { label: "wall", restitution: WALL_RESTITUTION, friction: 0 } as const;
  addSegment(world, 0, 0, TANK_W, 0, wall);
  addSegment(world, TANK_W, 0, TANK_W, TANK_H, wall);
  addSegment(world, TANK_W, TANK_H, 0, TANK_H, wall);
  addSegment(world, 0, TANK_H, 0, 0, wall);
  for (const x of [RIM_LEFT, RIM_RIGHT]) {
    addCircle(world, "static", RIM_R, {
      label: "rim",
      x,
      y: RIM_Y,
      restitution: WALL_RESTITUTION,
      friction: 0,
    });
  }
  const body = addCircle(world, "dynamic", BALL_R, {
    label: "ball",
    x: ball.x,
    y: ball.y,
    vx: ball.vx,
    vy: ball.vy,
    restitution: WALL_RESTITUTION,
    friction: 0,
    damping: DRAG,
  });
  stepWorld(world);
  return {
    ball: { x: body.x, y: body.y, vx: body.vx, vy: body.vy },
    bounced: world.events.some((event) => event.kind === "hit"),
  };
};
