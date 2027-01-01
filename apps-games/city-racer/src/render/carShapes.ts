import type { Builder, P3 } from "./geometry";
import { type Rgb, rgb } from "./palette";
import { cap, type Finish, PART, skin } from "./skin";

export const DARK: Finish = [rgb("#14131A"), PART.matte];
export const GLASS: Finish = [rgb("#10182A"), PART.glass];
export const CHROME: Finish = [rgb("#B9BCC6"), PART.metal];
export const PAINT: Finish = [[1, 1, 1], PART.paint];
export const HEAD: Finish = [[1, 0.95, 0.85], PART.head];
export const TAIL: Finish = [[0.9, 0.1, 0.05], PART.tail];
export const AMBER: Finish = [[0.9, 0.5, 0.05], PART.amber];
export const REVERSE: Finish = [[0.8, 0.8, 0.8], PART.reverse];
export const gloss = (color: Rgb): Finish => [color, PART.gloss];
export const matte = (color: Rgb): Finish => [color, PART.matte];

/** z, half width, lower edge, shoulder height, top height. Heights are above the road. */
type Station = readonly [number, number, number, number, number];
/** z, roof height, half width where it meets the body. */
type Roof = readonly [number, number, number];

export interface Shape {
  body: readonly Station[];
  cabin?: readonly Roof[];
  /** Where the top of the cabin is painted; before and after it are the screens. */
  roof: readonly [number, number];
  /** Painted posts between the side windows. */
  pillars: readonly number[];
  /** z, radius, how high the opening is cut. */
  arches: readonly (readonly [number, number, number])[];
  /** Height of the middle of an arch. */
  hub?: number;
}

/** A value from a table of stations, eased between them. */
function along(table: readonly (readonly number[])[], z: number, column: number): number {
  let i = 0;
  while (i < table.length - 2 && z > (table[i + 1]?.[0] as number)) i++;
  const a = table[i] as readonly number[];
  const b = table[i + 1] as readonly number[];
  const t = Math.min(
    1,
    Math.max(0, (z - (a[0] as number)) / ((b[0] as number) - (a[0] as number))),
  );
  const s = (t * t * (3 - 2 * t) + t) / 2;
  return (a[column] as number) + ((b[column] as number) - (a[column] as number)) * s;
}

const WHEEL_Y = 0.35;

function lower(shape: Shape, z: number): number {
  let y = along(shape.body, z, 2);
  for (const [at, radius, top] of shape.arches) {
    const d = Math.abs(z - at);
    if (d < radius)
      y = Math.max(y, Math.min(top, (shape.hub ?? WHEEL_Y) + Math.sqrt(radius * radius - d * d)));
  }
  return y;
}

/** Both halves from one: lower edge, over the top, to the other lower edge. */
const mirror = (half: readonly (readonly [number, number])[], z: number): P3[] => [
  ...half.map(([x, y]) => [x, y, z] as const),
  ...half
    .slice(0, -1)
    .reverse()
    .map(([x, y]) => [-x, y, z] as const),
];

export function bodySection(shape: Shape, z: number, coarse = false): P3[] {
  const w = along(shape.body, z, 1);
  const y0 = lower(shape, z);
  const ys = along(shape.body, z, 3);
  const yt = along(shape.body, z, 4);
  const side = Math.max(0.02, ys - y0);
  const half: [number, number][] = [
    [0.9 * w, y0],
    [0.985 * w, y0 + 0.035],
    [w, y0 + side * 0.42],
    [0.975 * w, y0 + side * 0.76],
    [0.93 * w, ys - 0.025],
    [0.84 * w, ys + 0.015],
    [0.6 * w, ys + (yt - ys) * 0.65],
    [0.3 * w, yt - 0.004],
    [0, yt],
  ];
  return mirror(coarse ? ([0, 2, 5, 8].map((i) => half[i]) as [number, number][]) : half, z);
}

function cabinSection(shape: Shape, z: number, coarse = false): P3[] {
  const table = shape.cabin as readonly Roof[];
  const w = along(table, z, 2);
  const base = along(shape.body, z, 3) - 0.04;
  const h = Math.max(0.01, along(table, z, 1) - base);
  const half: [number, number][] = [
    [w * 1.08, 0],
    [w * 1.01, 0.38],
    [w * 0.9, 0.82],
    [w * 0.83, 0.94],
    [w * 0.6, 1],
    [0, 1.02],
  ];
  const points = half.map(([x, t]) => [x, base + h * t] as [number, number]);
  return mirror(coarse ? ([0, 2, 4, 5].map((i) => points[i]) as [number, number][]) : points, z);
}

const spaced = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));

/** Cross-sections over each arch, spaced round its curve so the opening comes out round. */
function withArches(zs: readonly number[], { arches }: Shape): number[] {
  const over = arches.flatMap(([at, radius]) =>
    [-1, -0.87, -0.5, 0, 0.5, 0.87, 1].map((k) => at + radius * k),
  );
  const clear = zs.filter((z) => arches.every(([at, radius]) => Math.abs(z - at) > radius + 0.08));
  return [...clear, ...over].sort((a, b) => a - b);
}

const range = (table: readonly (readonly number[])[]) =>
  [table[0]?.[0] as number, table.at(-1)?.[0] as number] as const;

/** The body skin with its underside and ends, and the glass house on top. */
export function shell(
  b: Builder,
  shape: Shape,
  rows: number,
  options: {
    coarse?: boolean;
    roundArches?: boolean;
    paint?: (z: number, edge: number) => Finish;
    top?: (z: number, edge: number) => Finish;
  } = {},
): void {
  const { coarse = false } = options;
  const [from, to] = range(shape.body);
  const even = spaced(from, to, rows);
  const zs = options.roundArches ? withArches(even, shape) : even;
  const body = zs.map((z) => bodySection(shape, z, coarse));
  const columns = (body[0]?.length ?? 1) - 1;
  const middle = (i: number) => ((zs[i] as number) + (zs[i + 1] as number)) / 2;
  skin(b, body, (i, j) => {
    const edge = Math.min(j, columns - 1 - j);
    if (edge === 0) return DARK;
    return options.paint?.(middle(i), coarse ? edge * 2.5 : edge) ?? PAINT;
  });
  for (let i = 0; i + 1 < body.length; i++) {
    const a = body[i] as P3[];
    const c = body[i + 1] as P3[];
    b.face(
      a[0] as P3,
      a[columns] as P3,
      c[columns] as P3,
      c[0] as P3,
      DARK[0],
      [0, -1, 0],
      DARK[1],
    );
  }
  cap(b, body[0] as P3[], -1, PAINT);
  cap(b, body.at(-1) as P3[], 1, PAINT);
  if (!shape.cabin) return;

  const [back, front] = range(shape.cabin);
  const cz = spaced(back, front, Math.max(6, Math.round(rows * 0.45)));
  const cabin = cz.map((z) => cabinSection(shape, z, coarse));
  const across = (cabin[0]?.length ?? 1) - 1;
  const step = (front - back) / (cz.length - 1);
  skin(b, cabin, (i, j) => {
    const z = ((cz[i] as number) + (cz[i + 1] as number)) / 2;
    const edge = Math.min(j, across - 1 - j) * (coarse ? 5 / 3 : 1);
    const top = z > shape.roof[0] && z < shape.roof[1];
    if (top && edge >= 2) return options.top?.(z, edge) ?? PAINT;
    if (top && shape.pillars.some((p) => Math.abs(z - p) <= step / 2)) return PAINT;
    // The posts beside the screens.
    if (!top && edge >= 1.5 && edge < 2.5) return PAINT;
    return GLASS;
  });
}
