import type { Rng } from "@web-games/kit";
import {
  addCircle,
  addSegment,
  type Body,
  createWorld,
  removeBody,
  stepWorld,
  type World,
} from "../../kits/physics";
import {
  CUSHION_RESTITUTION,
  DECELERATION,
  PIECE_RESTITUTION,
  POCKET_RADIUS,
  POCKETS,
  PUCK_MASS,
  PUCK_RADIUS,
  QUEEN_RADIUS,
  REST_SPEED,
  SIZE,
  STRIKER_ID,
  STRIKER_MASS,
  STRIKER_RADIUS,
} from "./constants";
import type { Piece, Striker } from "./types";

/** The core's own step: 1/60 s in two substeps, enough for the sweep to catch a 210 units/s strike. */
export const CORE_SIM = { substeps: 2 } as const;

export interface SimOptions {
  /** Fixed step in seconds; the default is the core's own 1/60. */
  readonly dt?: number;
  readonly substeps?: number;
}

/** Radius of a piece: the queen and the pucks are the same size. */
export const radiusOf = (piece: Pick<Piece, "kind">): number =>
  piece.kind === "queen" ? QUEEN_RADIUS : PUCK_RADIUS;

/** The result of rolling: every piece as it lies, the striker if it is still on the board, and what went down. */
export interface Rolled {
  readonly pieces: Piece[];
  readonly striker: Striker | null;
  /** Ids of pieces that fell into a pocket during this roll, in order. */
  readonly potted: number[];
  readonly strikerDown: boolean;
  /** True while anything on the board is still moving. */
  readonly moving: boolean;
}

interface Entry {
  readonly id: number;
  readonly body: Body;
  /** Cleared when the body falls in a pocket. */
  live: boolean;
}

export interface Table {
  readonly world: World;
  readonly entries: Entry[];
  readonly walls: Set<number>;
  readonly potted: number[];
  strikerDown: boolean;
}

const wall = { restitution: CUSHION_RESTITUTION, friction: 0 } as const;
const piece = { restitution: PIECE_RESTITUTION, friction: 0, damping: 0 } as const;

/**
 * The four cushions, each stopping a pocket's radius short of the corners: the gap is the pocket
 * mouth, so a piece that heads into a corner is never bounced off a wall before the pocket test
 * (a centre within 5.5 of the corner) can take it.
 */
const cushions = (world: World): number[] => {
  const near = POCKET_RADIUS;
  const far = SIZE - POCKET_RADIUS;
  const sides = [
    [near, 0, far, 0],
    [SIZE, near, SIZE, far],
    [far, SIZE, near, SIZE],
    [0, far, 0, near],
  ] as const;
  return sides.map(([ax, ay, bx, by]) => addSegment(world, ax, ay, bx, by, wall).id);
};

/** The board as a world: four cushions, the pieces still up and the striker, if any. */
export const createTable = (
  pieces: readonly Piece[],
  striker: Striker | null,
  rng: Rng,
  options: SimOptions = {},
): Table => {
  const world = createWorld({
    seed: 0,
    rng,
    restThreshold: 4,
    ...(options.dt === undefined ? {} : { dt: options.dt }),
    ...(options.substeps === undefined ? {} : { substeps: options.substeps }),
  });
  const walls = new Set(cushions(world));
  const entries: Entry[] = [];
  for (const p of pieces) {
    if (p.down) continue;
    const body = addCircle(world, "dynamic", radiusOf(p), {
      ...piece,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      mass: PUCK_MASS,
      label: `piece-${p.id}`,
    });
    entries.push({ id: p.id, body, live: true });
  }
  if (striker !== null) {
    const body = addCircle(world, "dynamic", STRIKER_RADIUS, {
      ...piece,
      x: striker.x,
      y: striker.y,
      vx: striker.vx,
      vy: striker.vy,
      mass: STRIKER_MASS,
      label: "striker",
    });
    entries.push({ id: STRIKER_ID, body, live: true });
  }
  return { world, entries, walls, potted: [], strikerDown: false };
};

/** Constant deceleration: speed falls by 24 units/s per second and a piece under the rest speed stops. */
const slow = (body: Body, dt: number): void => {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed === 0) return;
  const next = speed - DECELERATION * dt;
  const scale = next < REST_SPEED ? 0 : next / speed;
  body.vx *= scale;
  body.vy *= scale;
};

/**
 * The kit bounces two bodies by the larger of their restitutions, which is the pieces' 0.9, so a
 * hit on a cushion would bounce at 0.9. Scale the normal part of the bounce back to the cushion's 0.7.
 */
const softenCushions = (table: Table): void => {
  const factor = CUSHION_RESTITUTION / PIECE_RESTITUTION;
  const bodies = new Map(table.entries.map((e) => [e.body.id, e.body] as const));
  for (const event of table.world.events) {
    if (event.kind !== "hit" || !table.walls.has(event.a)) continue;
    const body = bodies.get(event.b);
    if (!body) continue;
    const along = body.vx * event.nx + body.vy * event.ny;
    if (along <= 0) continue;
    body.vx -= (1 - factor) * along * event.nx;
    body.vy -= (1 - factor) * along * event.ny;
  }
};

const inPocket = (body: Body): boolean =>
  POCKETS.some((pocket) => Math.hypot(body.x - pocket.x, body.y - pocket.y) < POCKET_RADIUS);

/** One step of the table: slow down, move, bounce, then take pieces that reached a pocket off the board. */
export const stepTable = (table: Table): void => {
  const { world } = table;
  for (const entry of table.entries) if (entry.live) slow(entry.body, world.dt);
  stepWorld(world);
  softenCushions(table);
  for (const entry of table.entries) {
    if (!entry.live || !inPocket(entry.body)) continue;
    entry.live = false;
    entry.body.vx = 0;
    entry.body.vy = 0;
    removeBody(world, entry.body.id);
    if (entry.id === STRIKER_ID) table.strikerDown = true;
    else table.potted.push(entry.id);
  }
};

/** True while any live body is faster than the rest speed. */
export const isMoving = (table: Table): boolean =>
  table.entries.some((e) => e.live && Math.hypot(e.body.vx, e.body.vy) >= REST_SPEED);

/** Reads the table back into plain pieces: positions and velocities, and the down flag for pieces that fell. */
export const readTable = (
  table: Table,
  pieces: readonly Piece[],
  striker: Striker | null,
): Rolled => {
  const byId = new Map(table.entries.map((e) => [e.id, e] as const));
  const moved = pieces.map((p): Piece => {
    const entry = byId.get(p.id);
    if (!entry) return p;
    if (!entry.live) return { ...p, down: true, vx: 0, vy: 0 };
    return { ...p, x: entry.body.x, y: entry.body.y, vx: entry.body.vx, vy: entry.body.vy };
  });
  const entry = striker === null ? undefined : byId.get(STRIKER_ID);
  const next: Striker | null =
    entry?.live === true
      ? { x: entry.body.x, y: entry.body.y, vx: entry.body.vx, vy: entry.body.vy }
      : null;
  return {
    pieces: moved,
    striker: next,
    potted: [...table.potted],
    strikerDown: table.strikerDown,
    moving: isMoving(table),
  };
};

/** One fixed step of rolling. The core calls it every step of a strike. */
export const rollStep = (
  pieces: readonly Piece[],
  striker: Striker | null,
  rng: Rng,
  options: SimOptions = CORE_SIM,
): Rolled => {
  const table = createTable(pieces, striker, rng, options);
  stepTable(table);
  return readTable(table, pieces, striker);
};

/**
 * Plays a strike out: the pieces as they lie once everything is at rest or `maxTicks` steps have
 * passed. Bots run it on a copy to try a strike. The table is built once and stepped, which gives
 * the same motion as the core's per-step `rollStep` (the world keeps no state between steps).
 */
export const rollOut = (
  pieces: readonly Piece[],
  striker: Striker | null,
  rng: Rng,
  maxTicks: number,
  options: SimOptions = {},
): Rolled => {
  const table = createTable(pieces, striker, rng, options);
  for (let i = 0; i < maxTicks && isMoving(table); i += 1) stepTable(table);
  const rolled = readTable(table, pieces, striker);
  return {
    ...rolled,
    pieces: rolled.pieces.map((p) => ({ ...p, vx: 0, vy: 0 })),
    striker: null,
    moving: false,
  };
};
