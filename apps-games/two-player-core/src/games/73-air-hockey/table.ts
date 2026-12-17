import type { Rng } from "@web-games/kit";
import {
  addCircle,
  addSegment,
  type Body,
  createWorld,
  driveKinematic,
  stepWorld,
  type World,
} from "../../kits/physics";
import type { PerSeat } from "../../match/seats";
import {
  HEIGHT,
  MOUTH_LEFT,
  MOUTH_RIGHT,
  PADDLE_RADIUS,
  PADDLE_SPEED,
  PUCK_DAMPING,
  PUCK_MAX_SPEED,
  PUCK_RADIUS,
  WALL_RESTITUTION,
  WIDTH,
} from "./constants";
import type { HockeyEvent, HockeyState, Mover, PaddleState } from "./types";

interface Table {
  readonly world: World;
  readonly puck: Body;
  readonly paddles: PerSeat<Body>;
}

const wall = { label: "wall", restitution: WALL_RESTITUTION, friction: 0 } as const;

/** Four walls with a gap at each goal mouth. The table is rebuilt every step, so state stays plain data. */
const buildTable = (state: HockeyState, rng: Rng): Table => {
  const world = createWorld({ seed: state.tick, rng, maxSpeed: PUCK_MAX_SPEED, restThreshold: 4 });
  addSegment(world, 0, 0, 0, HEIGHT, wall);
  addSegment(world, WIDTH, 0, WIDTH, HEIGHT, wall);
  addSegment(world, 0, 0, MOUTH_LEFT, 0, wall);
  addSegment(world, MOUTH_RIGHT, 0, WIDTH, 0, wall);
  addSegment(world, 0, HEIGHT, MOUTH_LEFT, HEIGHT, wall);
  addSegment(world, MOUTH_RIGHT, HEIGHT, WIDTH, HEIGHT, wall);
  const puck = addCircle(world, "dynamic", PUCK_RADIUS, {
    ...state.puck,
    label: "puck",
    restitution: WALL_RESTITUTION,
    friction: 0,
    damping: PUCK_DAMPING,
  });
  const paddle = (seat: "p1" | "p2"): Body =>
    addCircle(world, "kinematic", PADDLE_RADIUS, {
      x: state.paddles[seat].x,
      y: state.paddles[seat].y,
      label: `paddle-${seat}`,
      restitution: 0.9,
      friction: 0,
    });
  return { world, puck, paddles: { p1: paddle("p1"), p2: paddle("p2") } };
};

/** Keeps the puck on the rink if a squeeze between paddle and wall pushed it out of bounds. */
const contain = (puck: Mover): Mover => {
  let { x, y, vx, vy } = puck;
  const inMouth = x > MOUTH_LEFT && x < MOUTH_RIGHT;
  if (x < PUCK_RADIUS) [x, vx] = [PUCK_RADIUS, Math.abs(vx)];
  if (x > WIDTH - PUCK_RADIUS) [x, vx] = [WIDTH - PUCK_RADIUS, -Math.abs(vx)];
  if (!inMouth && y < PUCK_RADIUS && y > -PUCK_RADIUS * 2) [y, vy] = [PUCK_RADIUS, Math.abs(vy)];
  if (!inMouth && y > HEIGHT - PUCK_RADIUS && y < HEIGHT + PUCK_RADIUS * 2) {
    [y, vy] = [HEIGHT - PUCK_RADIUS, -Math.abs(vy)];
  }
  return { x, y, vx, vy };
};

export interface Stepped {
  readonly puck: Mover;
  readonly paddles: PerSeat<PaddleState>;
  readonly events: readonly HockeyEvent[];
  /** Seats whose paddle touched the puck this step. */
  readonly touched: readonly ("p1" | "p2")[];
}

const eventsOf = (table: Table): { events: HockeyEvent[]; touched: ("p1" | "p2")[] } => {
  const events = new Set<HockeyEvent>();
  const touched = new Set<"p1" | "p2">();
  for (const hit of table.world.events) {
    if (hit.kind !== "hit") continue;
    const other = hit.a === table.puck.id ? hit.b : hit.a;
    const label = table.world.bodies.find((body) => body.id === other)?.label ?? "";
    if (label === "paddle-p1" || label === "paddle-p2") {
      events.add("paddle");
      touched.add(label === "paddle-p1" ? "p1" : "p2");
    } else {
      events.add("wall");
    }
  }
  return { events: [...events], touched: [...touched] };
};

/** One fixed step: paddles chase their fingers at the speed cap, the puck moves and bounces. */
export const stepTable = (state: HockeyState, rng: Rng): Stepped => {
  const table = buildTable(state, rng);
  for (const seat of ["p1", "p2"] as const) {
    const paddle = state.paddles[seat];
    if (paddle.held) {
      driveKinematic(table.world, table.paddles[seat].id, paddle.tx, paddle.ty, PADDLE_SPEED);
    }
  }
  stepWorld(table.world);
  const { events, touched } = eventsOf(table);
  const moved = (seat: "p1" | "p2"): PaddleState => ({
    ...state.paddles[seat],
    x: table.paddles[seat].x,
    y: table.paddles[seat].y,
  });
  const { x, y, vx, vy } = table.puck;
  return {
    puck: contain({ x, y, vx, vy }),
    paddles: { p1: moved("p1"), p2: moved("p2") },
    events,
    touched,
  };
};
