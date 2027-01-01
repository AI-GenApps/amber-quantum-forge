import type { Builder, Facade, P3 } from "./geometry";
import type { Rgb } from "./palette";

/** A point on the ground. */
export type XZ = readonly [number, number];

export function toMetres(flat: readonly number[], scale: number): XZ[] {
  const out: XZ[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2)
    out.push([(flat[i] as number) * scale, (flat[i + 1] as number) * scale]);
  return out;
}

export function centroid(ring: readonly XZ[]): XZ {
  let x = 0;
  let z = 0;
  for (const p of ring) {
    x += p[0];
    z += p[1];
  }
  return [x / ring.length, z / ring.length];
}

export function scaled(ring: readonly XZ[], factor: number, about = centroid(ring)): XZ[] {
  return ring.map(([x, z]) => [
    about[0] + (x - about[0]) * factor,
    about[1] + (z - about[1]) * factor,
  ]);
}

export function inside(ring: readonly XZ[], [x, z]: XZ): boolean {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i] as XZ;
    const [bx, bz] = ring[j] as XZ;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within;
  }
  return within;
}

/** Walls round a ring given anticlockwise (holes clockwise), facing out. */
export function walls(
  builder: Builder,
  ring: readonly XZ[],
  y0: number,
  y1: number,
  color: Rgb,
  facade?: Facade,
): void {
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length] as XZ;
    builder.wall(ax, az, bx, bz, y0, y1, color, facade);
  });
}

/** A flat roof from the map's triangles over the outline and its holes. */
export function roof(
  builder: Builder,
  rings: readonly (readonly XZ[])[],
  triangles: readonly number[],
  y: number,
  color: Rgb,
): void {
  const points = rings.flat();
  for (let i = 0; i + 2 < triangles.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => {
      const [x, z] = points[triangles[i + k] as number] as XZ;
      return [x, y, z] as P3;
    }) as [P3, P3, P3];
    builder.tri(a, b, c, color);
  }
}

/** Slopes from a ring up to one point. */
export function pyramid(
  builder: Builder,
  ring: readonly XZ[],
  y0: number,
  y1: number,
  color: Rgb,
): void {
  const [x, z] = centroid(ring);
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length] as XZ;
    builder.tri([ax, y0, az], [bx, y0, bz], [x, y1, z], color);
  });
}

/** A square of the given half width, anticlockwise seen from above. */
export function square([x, z]: XZ, half: number): XZ[] {
  return [
    [x - half, z + half],
    [x + half, z + half],
    [x + half, z - half],
    [x - half, z - half],
  ];
}
