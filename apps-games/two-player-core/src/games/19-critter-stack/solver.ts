import { type ContactPoint, collide, type Shape } from "./collide";
import {
  DT,
  FRICTION,
  GRAVITY,
  MAX_SPEED,
  PLATFORM_LEFT,
  PLATFORM_RIGHT,
  PLATFORM_THICKNESS,
  PLATFORM_TOP,
  RESTITUTION,
  SUBSTEPS,
} from "./constants";
import { HULLS } from "./hulls";
import type { Piece, Vec } from "./types";

/** A small rigid body: the platform is one with no mass, a piece is one with its hull's mass. */
interface Body {
  readonly id: number;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  w: number;
  readonly invMass: number;
  readonly invInertia: number;
  readonly radius: number;
  readonly local: readonly Vec[];
  readonly reach: number;
  world: readonly Vec[];
}

/** Impulses of the last step's contacts, keyed by the pair and the contact's place in it. */
export type Impulses = Readonly<Record<string, readonly [number, number]>>;

interface Constraint {
  readonly key: string;
  readonly a: Body;
  readonly b: Body;
  readonly point: ContactPoint;
  readonly rax: number;
  readonly ray: number;
  readonly rbx: number;
  readonly rby: number;
  readonly normalMass: number;
  readonly tangentMass: number;
  readonly bias: number;
  pn: number;
  pt: number;
}

const ITERATIONS = 12;
const BAUMGARTE = 0.2;
const SLOP = 0.02;
const BOUNCE_SPEED = 6;
/** Slow bodies lose a little speed each substep, so a resting tower comes to a stop. */
const REST_SPEED = 2;
const REST_DAMPING = 0.97;
/** A circle in contact loses a little spin each substep (rolling resistance), so it stops on flat ground. */
const ROLL_DAMPING = 0.985;

const worldVerts = (body: Body): readonly Vec[] => {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return body.local.map((p) => ({
    x: body.x + p.x * cos - p.y * sin,
    y: body.y + p.x * sin + p.y * cos,
  }));
};

const PLATFORM_ID = -1;

const platformBody = (): Body => {
  const hw = (PLATFORM_RIGHT - PLATFORM_LEFT) / 2;
  const hh = PLATFORM_THICKNESS / 2;
  const body: Body = {
    id: PLATFORM_ID,
    x: (PLATFORM_LEFT + PLATFORM_RIGHT) / 2,
    y: PLATFORM_TOP + hh,
    angle: 0,
    vx: 0,
    vy: 0,
    w: 0,
    invMass: 0,
    invInertia: 0,
    radius: 0,
    local: [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ],
    reach: Math.hypot(hw, hh),
    world: [],
  };
  body.world = worldVerts(body);
  return body;
};

const bodyOf = (piece: Piece): Body => {
  const hull = HULLS[piece.hull];
  const body: Body = {
    id: piece.id,
    x: piece.x,
    y: piece.y,
    angle: piece.angle,
    vx: piece.vx,
    vy: piece.vy,
    w: piece.w,
    invMass: 1 / hull.area,
    invInertia: 1 / hull.inertia,
    radius: hull.radius,
    local: hull.verts,
    reach: hull.reach,
    world: [],
  };
  body.world = worldVerts(body);
  return body;
};

const shapeOf = (body: Body): Shape => ({
  x: body.x,
  y: body.y,
  radius: body.radius,
  verts: body.world,
});

const relativeVelocity = (c: Constraint): Vec => ({
  x: c.b.vx - c.b.w * c.rby - (c.a.vx - c.a.w * c.ray),
  y: c.b.vy + c.b.w * c.rbx - (c.a.vy + c.a.w * c.rax),
});

const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

const prepare = (a: Body, b: Body, point: ContactPoint, key: string, h: number): Constraint => {
  const rax = point.x - a.x;
  const ray = point.y - a.y;
  const rbx = point.x - b.x;
  const rby = point.y - b.y;
  const massAlong = (dx: number, dy: number): number => {
    const ca = cross(rax, ray, dx, dy);
    const cb = cross(rbx, rby, dx, dy);
    const sum = a.invMass + b.invMass + a.invInertia * ca * ca + b.invInertia * cb * cb;
    return sum > 0 ? 1 / sum : 0;
  };
  const constraint: Constraint = {
    key,
    a,
    b,
    point,
    rax,
    ray,
    rbx,
    rby,
    normalMass: massAlong(point.nx, point.ny),
    tangentMass: massAlong(-point.ny, point.nx),
    bias: 0,
    pn: 0,
    pt: 0,
  };
  const v = relativeVelocity(constraint);
  const closing = v.x * point.nx + v.y * point.ny;
  // Apart: let the bodies close the gap and no more. Overlapping: push out, and bounce if it hit hard.
  const bias =
    point.sep > 0
      ? -point.sep / h
      : Math.max(
          (BAUMGARTE / h) * Math.max(0, -point.sep - SLOP),
          closing < -BOUNCE_SPEED ? -RESTITUTION * closing : 0,
        );
  return { ...constraint, bias };
};

const applyImpulse = (c: Constraint, ix: number, iy: number): void => {
  c.a.vx -= ix * c.a.invMass;
  c.a.vy -= iy * c.a.invMass;
  c.a.w -= c.a.invInertia * cross(c.rax, c.ray, ix, iy);
  c.b.vx += ix * c.b.invMass;
  c.b.vy += iy * c.b.invMass;
  c.b.w += c.b.invInertia * cross(c.rbx, c.rby, ix, iy);
};

/** Starts a contact from the impulse it carried last step, so a resting stack stays put. */
const warmStart = (c: Constraint, warm: Impulses): void => {
  const known = warm[c.key];
  if (known === undefined) return;
  c.pn = known[0];
  c.pt = Math.max(-FRICTION * c.pn, Math.min(FRICTION * c.pn, known[1]));
  applyImpulse(c, c.point.nx * c.pn - c.point.ny * c.pt, c.point.ny * c.pn + c.point.nx * c.pt);
};

const solve = (c: Constraint): void => {
  const { nx, ny } = c.point;
  // Friction first, so the normal impulse (which matters more for a stack) has the last word.
  const vt = relativeVelocity(c);
  const slide = vt.x * -ny + vt.y * nx;
  const limit = FRICTION * c.pn;
  const nextPt = Math.max(-limit, Math.min(limit, c.pt - c.tangentMass * slide));
  const dpt = nextPt - c.pt;
  c.pt = nextPt;
  applyImpulse(c, -ny * dpt, nx * dpt);
  const vn = relativeVelocity(c);
  const closing = vn.x * nx + vn.y * ny;
  const nextPn = Math.max(0, c.pn + c.normalMass * (c.bias - closing));
  const dpn = nextPn - c.pn;
  c.pn = nextPn;
  applyImpulse(c, nx * dpn, ny * dpn);
};

const contactsOf = (bodies: readonly Body[], h: number): Constraint[] => {
  const constraints: Constraint[] = [];
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i] as Body;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j] as Body;
      if (a.invMass === 0 && b.invMass === 0) continue;
      const reach = a.reach + b.reach + 0.5;
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > reach * reach) continue;
      collide(shapeOf(a), shapeOf(b)).forEach((point, k) => {
        constraints.push(prepare(a, b, point, `${a.id}:${b.id}:${k}`, h));
      });
    }
  }
  return constraints;
};

const substep = (bodies: readonly Body[], h: number, warm: Impulses): Constraint[] => {
  for (const body of bodies) {
    if (body.invMass === 0) continue;
    body.vy += GRAVITY * h;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > MAX_SPEED) {
      body.vx *= MAX_SPEED / speed;
      body.vy *= MAX_SPEED / speed;
    }
  }
  const constraints = contactsOf(bodies, h);
  for (const c of constraints) warmStart(c, warm);
  // Alternating the order cancels the sideways bias of solving contacts one after the other.
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) for (const c of constraints) solve(c);
    else for (let k = constraints.length - 1; k >= 0; k -= 1) solve(constraints[k] as Constraint);
  }
  for (const c of constraints) {
    if (c.pn > 0 && c.a.radius > 0) c.a.w *= ROLL_DAMPING;
    if (c.pn > 0 && c.b.radius > 0) c.b.w *= ROLL_DAMPING;
  }
  for (const body of bodies) {
    if (body.invMass === 0) continue;
    if (Math.hypot(body.vx, body.vy) < REST_SPEED && Math.abs(body.w) * body.reach < REST_SPEED) {
      body.vx *= REST_DAMPING;
      body.vy *= REST_DAMPING;
      body.w *= REST_DAMPING;
    }
    body.x += body.vx * h;
    body.y += body.vy * h;
    body.angle += body.w * h;
    body.world = worldVerts(body);
  }
  return constraints;
};

export interface Stepped {
  readonly pieces: Piece[];
  /** Pass this back into the next step: warm starting keeps a resting tower still. */
  readonly impulses: Impulses;
}

/** One fixed step (1/60 s) of the tower: gravity, contacts, friction. Returns new pieces. */
export const stepPieces = (pieces: readonly Piece[], warm: Impulses = {}): Stepped => {
  if (pieces.length === 0) return { pieces: [], impulses: {} };
  const bodies = [platformBody(), ...pieces.map(bodyOf)];
  const h = DT / SUBSTEPS;
  let last: Constraint[] = [];
  let carried = warm;
  for (let i = 0; i < SUBSTEPS; i += 1) {
    last = substep(bodies, h, carried);
    carried = Object.fromEntries(last.map((c) => [c.key, [c.pn, c.pt] as const]));
  }
  return {
    pieces: pieces.map((piece, i) => {
      const body = bodies[i + 1] as Body;
      return {
        ...piece,
        x: body.x,
        y: body.y,
        angle: body.angle,
        vx: body.vx,
        vy: body.vy,
        w: body.w,
      };
    }),
    impulses: carried,
  };
};

/** The platform outline, for the view and for the bot's landing maths. */
export const platformOutline = (): readonly Vec[] => platformBody().world;
