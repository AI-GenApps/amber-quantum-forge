import type { Contact } from "./contacts";
import { EPS } from "./math";
import type { Body, World } from "./types";

const SLOP = 0.005;
const CORRECTION = 0.8;

/**
 * Applies the bounce and sliding-friction impulse for a contact whose normal points from a to b.
 * Returns the normal impulse, 0 when the bodies were already separating.
 */
export const resolveVelocity = (world: World, a: Body, b: Body, nx: number, ny: number): number => {
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return 0;
  let rvx = b.vx - a.vx;
  let rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0;
  const bounce = -vn < world.restThreshold ? 0 : Math.max(a.restitution, b.restitution);
  const jn = (-(1 + bounce) * vn) / invSum;
  a.vx -= jn * a.invMass * nx;
  a.vy -= jn * a.invMass * ny;
  b.vx += jn * b.invMass * nx;
  b.vy += jn * b.invMass * ny;

  rvx = b.vx - a.vx;
  rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  const tx = rvx - along * nx;
  const ty = rvy - along * ny;
  const slide = Math.hypot(tx, ty);
  if (slide > EPS) {
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.min(slide / invSum, mu * jn);
    a.vx += (jt * a.invMass * tx) / slide;
    a.vy += (jt * a.invMass * ty) / slide;
    b.vx -= (jt * b.invMass * tx) / slide;
    b.vy -= (jt * b.invMass * ty) / slide;
  }
  return jn;
};

/** Pushes two overlapping bodies apart in proportion to their inverse masses. */
export const separate = (a: Body, b: Body, contact: Contact): void => {
  const invSum = a.invMass + b.invMass;
  const push = (Math.max(contact.depth - SLOP, 0) * CORRECTION) / invSum;
  a.x -= contact.nx * push * a.invMass;
  a.y -= contact.ny * push * a.invMass;
  b.x += contact.nx * push * b.invMass;
  b.y += contact.ny * push * b.invMass;
};
