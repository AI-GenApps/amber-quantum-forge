import { type Builder, normal, type P3 } from "./geometry";
import type { Rgb } from "./palette";

/** A colour and a material id, see `PART`. */
export type Finish = readonly [Rgb, number];

/** What the paint shader reads from a vertex's fourth colour value. */
export const PART = {
  paint: 1,
  gloss: 0.9,
  glass: 0.8,
  matte: 0.7,
  metal: 0.6,
  head: 0.5,
  tail: 0.4,
  amber: 0.3,
  glow: 0.2,
  reverse: 0.1,
} as const;

/** Edges folded more sharply than this stay sharp. */
const CREASE = Math.cos((48 * Math.PI) / 180);

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/**
 * A smooth surface through cross-sections. Every row has the same number of points, running from
 * one lower edge over the top to the other.
 */
export function skin(
  b: Builder,
  rows: readonly (readonly P3[])[],
  finish: (i: number, j: number) => Finish,
): void {
  const columns = (rows[0]?.length ?? 1) - 1;
  const at = (i: number, j: number) => rows[i]?.[j] as P3;
  const faces = rows.slice(1).map((_, i) =>
    Array.from({ length: columns }, (_, j) => {
      const across = sub(at(i + 1, j + 1), at(i, j));
      const other = sub(at(i, j + 1), at(i + 1, j));
      let n = unit([
        across[1] * other[2] - across[2] * other[1],
        across[2] * other[0] - across[0] * other[2],
        across[0] * other[1] - across[1] * other[0],
      ]);
      // Outward is away from the middle of the section.
      const row = rows[i] as readonly P3[];
      const low = row[0] as P3;
      const out = sub(at(i, j), [0, low[1], at(i, j)[2]]);
      const next = sub(at(i + 1, j + 1), [0, low[1], at(i + 1, j + 1)[2]]);
      if (dot(n, [out[0] + next[0], out[1] + next[1], 0]) < 0) n = [-n[0], -n[1], -n[2]];
      return n;
    }),
  );
  const smooth = (i: number, j: number, own: P3): P3 => {
    const sum: [number, number, number] = [0, 0, 0];
    for (const r of [i - 1, i]) {
      for (const c of [j - 1, j]) {
        const n = faces[r]?.[c];
        if (!n || dot(n, own) < CREASE) continue;
        sum[0] += n[0];
        sum[1] += n[1];
        sum[2] += n[2];
      }
    }
    return unit(sum);
  };
  faces.forEach((row, i) => {
    row.forEach((own, j) => {
      const [color, id] = finish(i, j);
      const corners = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ] as const;
      for (const pick of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        const points = pick.map((k) => at(...(corners[k] as readonly [number, number]))) as [
          P3,
          P3,
          P3,
        ];
        const normals = pick.map((k) => {
          const [r, c] = corners[k] as readonly [number, number];
          return smooth(r, c, own);
        }) as [P3, P3, P3];
        if (dot(normal(...points), own) < 0) {
          points.reverse();
          normals.reverse();
        }
        b.soft(points, normals, color, id);
      }
    });
  });
}

/** A flat lid over an open section, facing `way` along z. */
export function cap(b: Builder, row: readonly P3[], way: 1 | -1, [color, id]: Finish): void {
  const z = row[0]?.[2] ?? 0;
  const y = row.reduce((sum, p) => sum + p[1], 0) / row.length;
  const middle: P3 = [0, y, z];
  for (let i = 0; i < row.length; i++) {
    const a = row[i] as P3;
    const c = row[(i + 1) % row.length] as P3;
    const front = normal(middle, a, c)[2] * way > 0;
    b.tri(middle, front ? a : c, front ? c : a, color, undefined, undefined, id);
  }
}

/** A flat panel on the front or back, facing `way` along z. */
export function end(
  b: Builder,
  z: number,
  way: 1 | -1,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  [color, id]: Finish,
): void {
  b.face([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, [0, 0, way], id);
}

/** A flat panel on both sides, at plus and minus `x`. */
export function sides(
  b: Builder,
  x: number,
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  [color, id]: Finish,
): void {
  for (const s of [-1, 1])
    b.face(
      [x * s, y0, z0],
      [x * s, y0, z1],
      [x * s, y1, z1],
      [x * s, y1, z0],
      color,
      [s, 0, 0],
      id,
    );
}

/**
 * A shape cut from its side view (z, y pairs round the outline, which may be hollow) and pushed
 * across the car, with the long side edges bevelled.
 */
export function prism(
  b: Builder,
  outline: readonly (readonly [number, number])[],
  half: number,
  bevel: number,
  [color, id]: Finish,
): void {
  const at = (i: number) => outline[(i + outline.length) % outline.length] as [number, number];
  // The sign of the enclosed area says which way round the outline goes.
  const way = Math.sign(
    outline.reduce((sum, [z, y], i) => sum + z * at(i + 1)[1] - at(i + 1)[0] * y, 0),
  );
  /** Square to the edge from point `i`, pointing out of the shape, as (z, y). */
  const out = (i: number): [number, number] => {
    const dz = at(i + 1)[0] - at(i)[0];
    const dy = at(i + 1)[1] - at(i)[1];
    const length = Math.hypot(dz, dy) || 1;
    return [(way * dy) / length, (-way * dz) / length];
  };
  /** Each corner moved in by the bevel from both of its edges. */
  const inset = outline.map(([z, y], i) => {
    const [az, ay] = out(i - 1 + outline.length);
    const [bz, by] = out(i);
    const k = bevel / Math.max(0.5, 1 + az * bz + ay * by);
    return [z - (az + bz) * k, y - (ay + by) * k] as const;
  });
  const cz = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    const [az, ay] = at(i);
    const [bz, by] = at(j);
    const [iz, iy] = inset[i] as readonly [number, number];
    const [jz, jy] = inset[j] as readonly [number, number];
    const [oz, oy] = out(i);
    const w = half - bevel;
    b.face([-w, ay, az], [w, ay, az], [w, by, bz], [-w, by, bz], color, [0, oy, oz], id);
    for (const s of [-1, 1]) {
      b.face(
        [w * s, ay, az],
        [w * s, by, bz],
        [half * s, jy, jz],
        [half * s, iy, iz],
        color,
        [s, oy, oz],
        id,
      );
      const end: P3 = [half * s, iy, iz];
      b.face([half * s, cy, cz], [half * s, jy, jz], end, end, color, [s, 0, 0], id);
    }
  }
}

/** A box that carries a material id. */
export function block(
  b: Builder,
  x: number,
  y: number,
  z: number,
  hx: number,
  hy: number,
  hz: number,
  [color, id]: Finish,
): void {
  b.box(x, y, z, hx, hy, hz, color, 0, 1, id);
}
