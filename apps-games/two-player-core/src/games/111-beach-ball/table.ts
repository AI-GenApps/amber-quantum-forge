import type { Rng } from "@web-games/kit";
import {
  addCircle,
  addSegment,
  type Body,
  createWorld,
  stepWorld,
  type World,
} from "../../kits/physics";
import type { PerSeat, Seat } from "../../match/seats";
import {
  BALL_DRAG,
  BALL_MASS,
  BALL_MAX_SPEED,
  BALL_R,
  CONTACT_RESTITUTION,
  POOL_H,
  POOL_W,
  SWIMMER_MASS,
  SWIMMER_R,
  WALL_RESTITUTION,
} from "./constants";
import type { BallEvent, Mover, Swimmer } from "./types";

interface Table {
  readonly world: World;
  readonly ball: Body;
  readonly swimmers: PerSeat<Body>;
}

const REACH = 30;

/**
 * The pool for one step: two side walls (the end lines are open: a ball over one is a goal), the
 * ball, and both swimmers as kinematic circles that carry their own velocity into the ball. Rebuilt
 * every step, so the state stays plain data.
 */
const buildTable = (ball: Mover, swimmers: PerSeat<Swimmer>, tick: number, rng: Rng): Table => {
  const world = createWorld({ seed: tick, rng, maxSpeed: BALL_MAX_SPEED, restThreshold: 4 });
  const wall = { label: "wall", restitution: WALL_RESTITUTION, friction: 0 } as const;
  addSegment(world, 0, -REACH, 0, POOL_H + REACH, wall);
  addSegment(world, POOL_W, -REACH, POOL_W, POOL_H + REACH, wall);
  const ballBody = addCircle(world, "dynamic", BALL_R, {
    x: ball.x,
    y: ball.y,
    vx: ball.vx,
    vy: ball.vy,
    label: "ball",
    mass: BALL_MASS,
    restitution: CONTACT_RESTITUTION,
    friction: 0,
    damping: BALL_DRAG,
  });
  const swimmer = (seat: Seat): Body =>
    addCircle(world, "kinematic", SWIMMER_R, {
      x: swimmers[seat].x,
      y: swimmers[seat].y,
      vx: swimmers[seat].vx,
      vy: swimmers[seat].vy,
      label: `swimmer-${seat}`,
      mass: SWIMMER_MASS,
      restitution: CONTACT_RESTITUTION,
      friction: 0,
    });
  return { world, ball: ballBody, swimmers: { p1: swimmer("p1"), p2: swimmer("p2") } };
};

/** Keeps the ball in the pool's width if a squeeze between a swimmer and a wall pushed it out. */
const contain = (ball: Mover): Mover => {
  let { x, vx } = ball;
  if (x < BALL_R) [x, vx] = [BALL_R, Math.abs(vx)];
  if (x > POOL_W - BALL_R) [x, vx] = [POOL_W - BALL_R, -Math.abs(vx)];
  return { x, y: ball.y, vx, vy: ball.vy };
};

const eventsOf = (table: Table): { events: BallEvent[]; touched: Seat[] } => {
  const events = new Set<BallEvent>();
  const touched = new Set<Seat>();
  for (const hit of table.world.events) {
    if (hit.kind !== "hit") continue;
    const other = hit.a === table.ball.id ? hit.b : hit.a;
    const label = table.world.bodies.find((body) => body.id === other)?.label ?? "";
    if (label === "swimmer-p1" || label === "swimmer-p2") {
      events.add("hit");
      touched.add(label === "swimmer-p1" ? "p1" : "p2");
    } else {
      events.add("wall");
    }
  }
  return { events: [...events], touched: [...touched] };
};

export interface Stepped {
  readonly ball: Mover;
  readonly swimmers: PerSeat<Mover>;
  readonly events: readonly BallEvent[];
}

/** One fixed step of the pool: the swimmers carry their velocity, the ball moves, bounces and slows. */
export const stepTable = (
  ball: Mover,
  swimmers: PerSeat<Swimmer>,
  tick: number,
  rng: Rng,
): Stepped => {
  const table = buildTable(ball, swimmers, tick, rng);
  stepWorld(table.world);
  const { events } = eventsOf(table);
  const at = (seat: Seat): Mover => {
    const { x, y, vx, vy } = table.swimmers[seat];
    return { x, y, vx, vy };
  };
  const { x, y, vx, vy } = table.ball;
  return { ball: contain({ x, y, vx, vy }), swimmers: { p1: at("p1"), p2: at("p2") }, events };
};
