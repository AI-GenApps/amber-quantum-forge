import { canCollide, contactBetween } from "./contacts";
import { resolveVelocity, separate } from "./solve";
import { sweepAgainst } from "./sweep";
import type { Body, World } from "./types";

/** Gap left between a ball and the surface it just hit so the next sweep starts clear of it. */
const SKIN = 1e-4;
const MAX_BOUNCES = 4;

const clampSpeed = (body: Body, maxSpeed: number): void => {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > maxSpeed) {
    body.vx *= maxSpeed / speed;
    body.vy *= maxSpeed / speed;
  }
};

/**
 * Moves a dynamic circle through one substep, stopping at the first surface it would cross
 * (continuous collision detection), bouncing and carrying on with the time that is left.
 */
const moveCircle = (world: World, ball: Body, obstacles: Body[], span: number): void => {
  if (ball.shape.type !== "circle") return;
  const radius = ball.shape.r;
  let remaining = span;
  let elapsed = 0;
  for (let bounce = 0; bounce < MAX_BOUNCES; bounce += 1) {
    let best: { t: number; nx: number; ny: number; other: Body } | null = null;
    for (const other of obstacles) {
      if (!canCollide(ball, other)) continue;
      const hit = sweepAgainst(
        ball.x,
        ball.y,
        radius,
        (ball.vx - other.vx) * remaining,
        (ball.vy - other.vy) * remaining,
        other,
        other.x + other.vx * elapsed,
        other.y + other.vy * elapsed,
      );
      if (hit && (!best || hit.t < best.t)) best = { ...hit, other };
    }
    if (!best) {
      ball.x += ball.vx * remaining;
      ball.y += ball.vy * remaining;
      return;
    }
    const travelled = best.t * remaining;
    ball.x += ball.vx * travelled + best.nx * SKIN;
    ball.y += ball.vy * travelled + best.ny * SKIN;
    elapsed += travelled;
    remaining -= travelled;
    const impulse = resolveVelocity(world, best.other, ball, best.nx, best.ny);
    if (impulse > 0) {
      world.events.push({
        kind: "hit",
        a: best.other.id,
        b: ball.id,
        impulse,
        nx: best.nx,
        ny: best.ny,
      });
    }
  }
  // Trapped between surfaces: hold position for the rest of the substep rather than tunnel.
};

const solveContacts = (world: World): void => {
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i] as Body;
    if (a.sensor) continue;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j] as Body;
      if (b.sensor || !canCollide(a, b)) continue;
      const contact = contactBetween(a, b);
      if (!contact) continue;
      separate(a, b, contact);
      const impulse = resolveVelocity(world, a, b, contact.nx, contact.ny);
      if (impulse > 0) {
        world.events.push({
          kind: "hit",
          a: a.id,
          b: b.id,
          impulse,
          nx: contact.nx,
          ny: contact.ny,
        });
      }
    }
  }
};

const reportSensors = (world: World): void => {
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i] as Body;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j] as Body;
      if (!(a.sensor || b.sensor) || a.sensor === b.sensor) continue;
      if ((a.group & b.mask) === 0 || (b.group & a.mask) === 0) continue;
      const contact = contactBetween(a, b);
      if (!contact) continue;
      const sensorFirst = a.sensor;
      world.events.push({
        kind: "overlap",
        a: sensorFirst ? a.id : b.id,
        b: sensorFirst ? b.id : a.id,
        impulse: 0,
        nx: sensorFirst ? contact.nx : 0 - contact.nx,
        ny: sensorFirst ? contact.ny : 0 - contact.ny,
      });
    }
  }
};

/** Advances the world by one fixed step (`world.dt`), split into `world.substeps` substeps. */
export const stepWorld = (world: World): void => {
  world.events = [];
  const h = world.dt / world.substeps;
  for (let sub = 0; sub < world.substeps; sub += 1) {
    const dynamic = world.bodies.filter((body) => body.type === "dynamic");
    const obstacles = world.bodies.filter((body) => body.type !== "dynamic" && !body.sensor);
    for (const body of dynamic) {
      body.vx = (body.vx + world.gravityX * h) / (1 + body.damping * h);
      body.vy = (body.vy + world.gravityY * h) / (1 + body.damping * h);
      clampSpeed(body, world.maxSpeed);
    }
    for (const body of dynamic) {
      if (body.sensor) {
        body.x += body.vx * h;
        body.y += body.vy * h;
      } else if (body.shape.type === "circle") {
        moveCircle(world, body, obstacles, h);
      } else {
        body.x += body.vx * h;
        body.y += body.vy * h;
      }
    }
    for (const body of world.bodies) {
      if (body.type === "kinematic") {
        body.x += body.vx * h;
        body.y += body.vy * h;
      }
    }
    solveContacts(world);
  }
  reportSensors(world);
  world.tick += 1;
};
