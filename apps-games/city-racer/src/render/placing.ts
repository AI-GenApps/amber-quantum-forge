import type { Track } from "@city-racer/core";
import { type CityMap, CM, type SurfaceKind } from "@city-racer/core/map";
import { inside, toMetres, type XZ } from "./shapes";

const CELL = 20;

function grid<T>(items: readonly T[], box: (item: T) => [number, number, number, number]) {
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const [x0, z0, x1, z1] = box(item);
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const key = `${i}_${j}`;
        const list = cells.get(key);
        if (list) list.push(item);
        else cells.set(key, [item]);
      }
    }
  }
  return (x: number, z: number) =>
    cells.get(`${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`) ?? [];
}

const bounds = (ring: readonly XZ[]): [number, number, number, number] => [
  Math.min(...ring.map((p) => p[0])),
  Math.min(...ring.map((p) => p[1])),
  Math.max(...ring.map((p) => p[0])),
  Math.max(...ring.map((p) => p[1])),
];

export interface Ground {
  /** Clear of every building by `radius` metres. */
  open(x: number, z: number, radius: number): boolean;
  on(x: number, z: number, ...kinds: SurfaceKind[]): boolean;
  /** Any land at all: false over the water. */
  land(x: number, z: number): boolean;
  /** Outside the circuit walls by `margin` metres. */
  beside(x: number, z: number, margin: number): boolean;
}

/** Where things may stand beside the road. */
export function groundOf(map: CityMap, track: Track): Ground {
  const rings = map.buildings.map((b) => toMetres(b.ring, CM));
  const walls = grid(rings, bounds);
  const triangles: { kind: SurfaceKind; corners: XZ[] }[] = [];
  for (const kind of ["road", "kerb", "paving", "park", "pier"] as const) {
    const { xz, tri } = map.surfaces[kind];
    for (let i = 0; i + 2 < tri.length; i += 3)
      triangles.push({
        kind,
        corners: [0, 1, 2].map((k) => {
          const v = tri[i + k] as number;
          return [(xz[v * 2] as number) * CM, (xz[v * 2 + 1] as number) * CM] as const;
        }),
      });
  }
  const surfaces = grid(triangles, (t) => bounds(t.corners));
  const under = (x: number, z: number) => surfaces(x, z).filter((t) => inside(t.corners, [x, z]));

  return {
    open(x, z, radius) {
      return [
        [0, 0],
        [radius, 0],
        [-radius, 0],
        [0, radius],
        [0, -radius],
      ].every(([dx, dz]) => {
        const p: XZ = [x + (dx as number), z + (dz as number)];
        return !walls(p[0], p[1]).some((ring) => inside(ring, p));
      });
    },
    on: (x, z, ...kinds) => under(x, z).some((t) => kinds.includes(t.kind)),
    land: (x, z) => under(x, z).length > 0,
    beside(x, z, margin) {
      const at = track.locate(x, z);
      return at.offset > at.right + margin || at.offset < -at.left - margin;
    },
  };
}
