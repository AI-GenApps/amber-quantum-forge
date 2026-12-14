import type {
  Body,
  BodyOptions,
  BodyType,
  Shape,
  World,
  WorldOptions,
  WorldSnapshot,
} from "./types";

export const DEFAULT_DT = 1 / 60;
export const DEFAULT_SUBSTEPS = 4;
export const DEFAULT_GROUP = 1;
export const DEFAULT_MASK = 0xffff;

export const createWorld = (options: WorldOptions): World => {
  const substeps = options.substeps ?? DEFAULT_SUBSTEPS;
  const dt = options.dt ?? DEFAULT_DT;
  if (!(dt > 0)) throw new RangeError(`physics dt must be positive, got ${dt}`);
  if (!Number.isInteger(substeps) || substeps < 1) {
    throw new RangeError(`physics substeps must be a positive integer, got ${substeps}`);
  }
  return {
    dt,
    substeps,
    gravityX: options.gravityX ?? 0,
    gravityY: options.gravityY ?? 0,
    maxSpeed: options.maxSpeed ?? 5000,
    restThreshold: options.restThreshold ?? 8,
    seed: options.seed,
    rng: options.rng,
    restoreRng: options.restoreRng,
    bodies: [],
    nextId: 1,
    tick: 0,
    events: [],
  };
};

const addBody = (world: World, type: BodyType, shape: Shape, options: BodyOptions): Body => {
  const mass = options.mass ?? 1;
  if (type === "dynamic" && !(mass > 0)) {
    throw new RangeError(`dynamic body needs a positive mass, got ${mass}`);
  }
  const body: Body = {
    id: world.nextId,
    label: options.label ?? "",
    type,
    shape,
    x: options.x ?? 0,
    y: options.y ?? 0,
    vx: type === "static" ? 0 : (options.vx ?? 0),
    vy: type === "static" ? 0 : (options.vy ?? 0),
    invMass: type === "dynamic" ? 1 / mass : 0,
    restitution: options.restitution ?? 0.5,
    friction: options.friction ?? 0.2,
    damping: options.damping ?? 0,
    sensor: options.sensor ?? false,
    group: options.group ?? DEFAULT_GROUP,
    mask: options.mask ?? DEFAULT_MASK,
  };
  world.nextId += 1;
  world.bodies.push(body);
  return body;
};

export const addCircle = (
  world: World,
  type: BodyType,
  radius: number,
  options: BodyOptions = {},
): Body => {
  if (!(radius > 0)) throw new RangeError(`circle radius must be positive, got ${radius}`);
  return addBody(world, type, { type: "circle", r: radius }, options);
};

export const addBox = (
  world: World,
  type: BodyType,
  halfWidth: number,
  halfHeight: number,
  options: BodyOptions = {},
): Body => {
  if (!(halfWidth > 0) || !(halfHeight > 0)) {
    throw new RangeError(`box half extents must be positive, got ${halfWidth} x ${halfHeight}`);
  }
  return addBody(world, type, { type: "aabb", hw: halfWidth, hh: halfHeight }, options);
};

/** A thin wall. Segments are static or kinematic only: a dynamic segment has no rotation to be useful. */
export const addSegment = (
  world: World,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  options: BodyOptions = {},
): Body => addBody(world, "static", { type: "segment", ax, ay, bx, by }, options);

/** Four static segments closing the rectangle (left, top, width, height). Returns them in order T R B L. */
export const addWalls = (
  world: World,
  left: number,
  top: number,
  width: number,
  height: number,
  options: BodyOptions = {},
): Body[] => {
  const right = left + width;
  const bottom = top + height;
  const base = { label: "wall", ...options };
  return [
    addSegment(world, left, top, right, top, { ...base, label: `${base.label}-top` }),
    addSegment(world, right, top, right, bottom, { ...base, label: `${base.label}-right` }),
    addSegment(world, right, bottom, left, bottom, { ...base, label: `${base.label}-bottom` }),
    addSegment(world, left, bottom, left, top, { ...base, label: `${base.label}-left` }),
  ];
};

export const getBody = (world: World, id: number): Body => {
  const body = world.bodies.find((candidate) => candidate.id === id);
  if (!body) throw new RangeError(`physics body ${id} does not exist`);
  return body;
};

export const findByLabel = (world: World, label: string): Body | undefined =>
  world.bodies.find((candidate) => candidate.label === label);

export const removeBody = (world: World, id: number): void => {
  world.bodies = world.bodies.filter((candidate) => candidate.id !== id);
};

/**
 * Moves a kinematic body to a target over the next step by giving it the matching velocity, so
 * balls it hits receive the paddle's speed. Players and bots both drive paddles through this.
 * `maxSpeed` caps how fast the paddle may travel (a slow bot is a fair bot).
 */
export const driveKinematic = (
  world: World,
  id: number,
  targetX: number,
  targetY: number,
  maxSpeed: number = world.maxSpeed,
): void => {
  const body = getBody(world, id);
  if (body.type !== "kinematic") throw new RangeError(`body ${id} is not kinematic`);
  let vx = (targetX - body.x) / world.dt;
  let vy = (targetY - body.y) / world.dt;
  const speed = Math.hypot(vx, vy);
  if (speed > maxSpeed) {
    vx *= maxSpeed / speed;
    vy *= maxSpeed / speed;
  }
  body.vx = vx;
  body.vy = vy;
};

const copyBody = (body: Body): Body => ({ ...body, shape: { ...body.shape } });

export const snapshotWorld = (world: World): WorldSnapshot => ({
  tick: world.tick,
  nextId: world.nextId,
  rng: world.rng.state(),
  bodies: world.bodies.map(copyBody),
});

/** An independent copy. Bots clone a world to try a shot before taking it; the clone steps identically. */
export const cloneWorld = (world: World): World => {
  if (!world.restoreRng) {
    throw new Error(
      "cloneWorld needs WorldOptions.restoreRng (pass createRngFromState from @web-games/kit)",
    );
  }
  return {
    ...world,
    rng: world.restoreRng(world.rng.state()),
    bodies: world.bodies.map(copyBody),
    events: [],
  };
};
