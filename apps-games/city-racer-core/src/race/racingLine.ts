import type { MapCircuit } from "../map/format";
import { rightOf, type Track } from "../track/track";

const GRAVITY = 9.81;
/** Metres the line keeps from each wall when the whole of it is followed. */
const MARGIN = 2;
const PASSES = 400;
const STEPS = [8, 4, 2, 1];

const cache = new WeakMap<MapCircuit, Map<number, number[]>>();

/**
 * The least-bending way round: metres right of the centre at each sample, using `share` of the
 * width. Takes a moment, so it is worked out once per circuit.
 */
export function racingLine(track: Track, share: number): number[] {
  let byShare = cache.get(track.circuit);
  if (!byShare) {
    byShare = new Map();
    cache.set(track.circuit, byShare);
  }
  let line = byShare.get(share);
  if (!line) {
    line = relax(track, share);
    byShare.set(share, line);
  }
  return line;
}

function relax(track: Track, share: number): number[] {
  const n = track.count;
  const offsets = new Array<number>(n).fill(0);
  if (share === 0) return offsets;
  const xs: number[] = [];
  const zs: number[] = [];
  const rx: number[] = [];
  const rz: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = track.point(i);
    const d = track.direction(i);
    const r = rightOf(d.x, d.z);
    xs.push(p.x);
    zs.push(p.z);
    rx.push(r.x);
    rz.push(r.z);
  }
  const low = track.circuit.left.map((v) => -Math.max(0, v / 100 - MARGIN) * share);
  const high = track.circuit.right.map((v) => Math.max(0, v / 100 - MARGIN) * share);
  const x = [...xs];
  const z = [...zs];
  for (let pass = 0; pass < PASSES; pass++)
    for (const step of STEPS)
      for (let i = 0; i < n; i++) {
        const a = (i - 2 * step + 2 * n) % n;
        const b = (i - step + n) % n;
        const c = (i + step) % n;
        const d = (i + 2 * step) % n;
        const tx =
          (4 * ((x[b] as number) + (x[c] as number)) - (x[a] as number) - (x[d] as number)) / 6;
        const tz =
          (4 * ((z[b] as number) + (z[c] as number)) - (z[a] as number) - (z[d] as number)) / 6;
        const want =
          (tx - (xs[i] as number)) * (rx[i] as number) +
          (tz - (zs[i] as number)) * (rz[i] as number);
        const old = offsets[i] as number;
        const next = Math.min(high[i] as number, Math.max(low[i] as number, (old + want) / 2));
        offsets[i] = next;
        x[i] = (xs[i] as number) + (rx[i] as number) * next;
        z[i] = (zs[i] as number) + (rz[i] as number) * next;
      }
  return offsets;
}

/** The points of a line. */
function points(track: Track, line: number[]) {
  return line.map((offset, i) => {
    const p = track.point(i);
    const d = track.direction(i);
    const r = rightOf(d.x, d.z);
    return { x: p.x + r.x * offset, z: p.z + r.z * offset };
  });
}

/** How sharply a line bends at each sample: 1 over the radius of the circle through it. */
export function curvature(track: Track, line: number[]): number[] {
  const at = points(track, line);
  const n = at.length;
  return at.map((p, i) => {
    const a = at[(i - 2 + n) % n] as { x: number; z: number };
    const b = at[(i + 2) % n] as { x: number; z: number };
    const ax = p.x - a.x;
    const az = p.z - a.z;
    const bx = b.x - p.x;
    const bz = b.z - p.z;
    const cx = b.x - a.x;
    const cz = b.z - a.z;
    const sides = Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * (cx * cx + cz * cz)) || 1;
    return (2 * Math.abs(ax * bz - az * bx)) / sides;
  });
}

/** The fastest speed at each sample of a line that still leaves room to brake for what follows. */
export function speedLimits(
  track: Track,
  line: number[],
  corner: number,
  braking: number,
  top: number,
): number[] {
  const n = track.count;
  const limits = curvature(track, line).map((k) =>
    Math.min(top, Math.sqrt((corner * GRAVITY) / Math.max(k, 1e-4))),
  );
  const at = points(track, line);
  for (let k = 2 * n - 1; k >= 0; k--) {
    const i = k % n;
    const a = at[i] as { x: number; z: number };
    const b = at[(i + 1) % n] as { x: number; z: number };
    const step = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2);
    const next = limits[(i + 1) % n] as number;
    limits[i] = Math.min(limits[i] as number, Math.sqrt(next * next + 2 * braking * step));
  }
  return limits;
}
