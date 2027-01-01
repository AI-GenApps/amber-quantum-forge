/** A vehicle as seen from above. `w` is the turn rate about y; positive turns left. */
export interface Box {
  x: number;
  z: number;
  /** Unit direction of the nose. */
  fx: number;
  fz: number;
  halfWidth: number;
  halfLength: number;
  vx: number;
  vz: number;
  w: number;
  mass: number;
}

const BOUNCE = 0.15;
/** Share of the real turning effect, and the most one hit gives (rad/s). */
const SPIN = 0.35;
const MAX_SPIN = 0.7;
/** Cars closing slower than this are resting on each other and part gently. */
const RESTING = 1;
const PART = 0.05;

const extent = (box: Box, x: number, z: number) =>
  box.halfLength * Math.abs(box.fx * x + box.fz * z) +
  box.halfWidth * Math.abs(box.fx * z - box.fz * x);

/** How far two boxes are into each other and which way apart, or nothing. */
export function overlap(a: Box, b: Box): { depth: number; nx: number; nz: number } | undefined {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const reach = a.halfLength + b.halfLength + 2;
  if (dx * dx + dz * dz > reach * reach) return undefined;
  let depth = Number.POSITIVE_INFINITY;
  let nx = 0;
  let nz = 0;
  for (const [x, z] of [
    [a.fx, a.fz],
    [-a.fz, a.fx],
    [b.fx, b.fz],
    [-b.fz, b.fx],
  ] as const) {
    const apart = dx * x + dz * z;
    const into = extent(a, x, z) + extent(b, x, z) - Math.abs(apart);
    if (into <= 0) return undefined;
    if (into < depth) {
      depth = into;
      const sign = apart < 0 ? -1 : 1;
      nx = x * sign;
      nz = z * sign;
    }
  }
  return { depth, nx, nz };
}

/**
 * Push two overlapping vehicles apart and trade their momentum, in plan view only: nothing is
 * lifted, tipped or rubbed. Returns the closing speed, or nothing when they are clear.
 */
export function collide(a: Box, b: Box): number | undefined {
  const hit = overlap(a, b);
  if (!hit) return undefined;
  const { nx, nz } = hit;
  const ia = 1 / a.mass;
  const ib = 1 / b.mass;
  const both = ia + ib;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  const depth = closing < RESTING ? Math.min(hit.depth, PART) : hit.depth;
  a.x -= (nx * depth * ia) / both;
  a.z -= (nz * depth * ia) / both;
  b.x += (nx * depth * ib) / both;
  b.z += (nz * depth * ib) / both;
  if (closing <= 0) return 0;
  const j = ((1 + BOUNCE) * closing) / both;
  a.vx -= nx * j * ia;
  a.vz -= nz * j * ia;
  b.vx += nx * j * ib;
  b.vz += nz * j * ib;
  // Where they touch: the middle of the stretch they share across the push.
  const tx = -nz;
  const tz = nx;
  const ca = a.x * tx + a.z * tz;
  const cb = b.x * tx + b.z * tz;
  const ea = extent(a, tx, tz);
  const eb = extent(b, tx, tz);
  const middle = (Math.max(ca - ea, cb - eb) + Math.min(ca + ea, cb + eb)) / 2;
  const turn = (box: Box, centre: number, sign: number) => {
    const inertia = (box.mass * (box.halfWidth ** 2 + box.halfLength ** 2)) / 3;
    const rate = (sign * j * (middle - centre) * SPIN) / inertia;
    box.w += Math.max(-MAX_SPIN, Math.min(MAX_SPIN, rate));
  };
  turn(a, ca, -1);
  turn(b, cb, 1);
  return closing;
}
