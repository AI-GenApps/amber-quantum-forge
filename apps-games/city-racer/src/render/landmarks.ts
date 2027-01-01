import type { Builder, Facade } from "./geometry";
import { COLOR, mix, shaded } from "./palette";
import { centroid, pyramid, roof, scaled, square, walls, type XZ } from "./shapes";

interface Site {
  b: Builder;
  ring: XZ[];
  tris: readonly number[];
  holes: XZ[][];
  /** Roof height from the map, metres. */
  height: number;
}

const facade = (style: number, top: number): Facade => ({ style, top, seed: 0.37 });

/** Stacked copies of the footprint, each a fraction of the size, up to a fraction of the height. */
function tiers(
  site: Site,
  style: number,
  color = COLOR.limestone as typeof COLOR.roof,
  steps: readonly [number, number][],
) {
  let from = 0;
  let last = site.ring;
  for (const [share, size] of steps) {
    const to = site.height * share;
    last = scaled(site.ring, size);
    walls(site.b, last, from, to, color, facade(style, to));
    roof(site.b, [last, ...site.holes], site.tris, to, COLOR.roof);
    from = to;
  }
  return last;
}

function block(site: Site, style: number, color: typeof COLOR.roof, top = site.height) {
  walls(site.b, site.ring, 0, top, color, facade(style, top));
  for (const hole of site.holes) walls(site.b, hole, 0, top, color, facade(style, top));
  roof(site.b, [site.ring, ...site.holes], site.tris, top, COLOR.roof);
}

const spire = (
  b: Builder,
  at: XZ,
  half: number,
  y0: number,
  y1: number,
  color = COLOR.cream as typeof COLOR.roof,
) => pyramid(b, square(at, half), y0, y1, color);

function radius(ring: readonly XZ[]): number {
  const [x, z] = centroid(ring);
  return ring.reduce((sum, p) => sum + Math.hypot(p[0] - x, p[1] - z), 0) / ring.length;
}

const LANDMARKS: Readonly<Record<string, (site: Site) => void>> = {
  /** A square base that turns into a square a quarter turn round, and a mast. */
  "one-wtc": (site) => {
    const at = centroid(site.ring);
    const base = site.ring;
    const middle = (i: number): XZ => {
      const [ax, az] = base[i] as XZ;
      const [bx, bz] = base[(i + 1) % 4] as XZ;
      return [(ax + bx) / 2, (az + bz) / 2];
    };
    const top = [0, 1, 2, 3].map(middle);
    const y0 = 56;
    const y1 = 417;
    walls(site.b, base, 0, y0, COLOR.blueGlass, facade(5, y0));
    for (let i = 0; i < 4; i++) {
      const a = base[i] as XZ;
      const c = base[(i + 1) % 4] as XZ;
      const t = top[i] as XZ;
      const u = top[(i + 1) % 4] as XZ;
      const width = Math.hypot(c[0] - a[0], c[1] - a[1]);
      // t lies over the middle of edge a-c and u over the middle of the next one.
      site.b.tri(
        [a[0], y0, a[1]],
        [c[0], y0, c[1]],
        [t[0], y1, t[1]],
        COLOR.blueGlass,
        facade(8, y1),
        [0, y0, width, y0, width / 2, y1],
      );
      site.b.tri([c[0], y0, c[1]], [u[0], y1, u[1]], [t[0], y1, t[1]], COLOR.teal, facade(8, y1), [
        width,
        y0,
        width,
        y1,
        0,
        y1,
      ]);
    }
    site.b.quad(
      [top[0]?.[0] ?? 0, y1, top[0]?.[1] ?? 0],
      [top[1]?.[0] ?? 0, y1, top[1]?.[1] ?? 0],
      [top[2]?.[0] ?? 0, y1, top[2]?.[1] ?? 0],
      [top[3]?.[0] ?? 0, y1, top[3]?.[1] ?? 0],
      COLOR.roof,
    );
    spire(site.b, at, 4, y1, 541);
  },
  "seventeen-state": (site) => block(site, 8, COLOR.teal),
  trinity: (site) => {
    const stone = COLOR.darkBrick;
    const nave = 22;
    walls(site.b, site.ring, 0, nave, stone, facade(2, nave));
    roof(site.b, [site.ring, ...site.holes], site.tris, nave, COLOR.trunk);
    pyramid(site.b, scaled(site.ring, 0.8), nave, nave + 9, COLOR.trunk);
    // The tower and spire stand over the door, at the Broadway (east) end.
    const fronts = site.ring.map((p, i) => [p, site.ring[(i + 1) % site.ring.length] as XZ]);
    const east = ([p, q]: XZ[]) => (p?.[0] ?? 0) + (q?.[0] ?? 0);
    const [p, q] = fronts.reduce((a, b) => (east(b) > east(a) ? b : a)) as [XZ, XZ];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const along: XZ = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const at: XZ = [(p[0] + q[0]) / 2 + along[1] * 7, (p[1] + q[1]) / 2 - along[0] * 7];
    /** A square round the middle of the tower, turned the way the church is. */
    const turned = (half: number) =>
      (
        [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ] as const
      ).map(
        ([u, v]): XZ => [at[0] + along[0] * u + along[1] * v, at[1] + along[1] * u - along[0] * v],
      );
    walls(site.b, turned(6), 0, 44, stone, facade(2, 44));
    for (const corner of turned(5.5)) spire(site.b, corner, 1, 44, 53, stone);
    spire(site.b, at, 5, 44, 84, shaded(stone, 1.15));
  },
  "custom-house": (site) => {
    const top = Math.min(site.height, 30);
    block(site, 2, COLOR.whiteStone, top);
    // A mansard: slopes up to a smaller flat roof.
    const upper = scaled(site.ring, 0.82);
    site.ring.forEach(([ax, az], i) => {
      const j = (i + 1) % site.ring.length;
      const [bx, bz] = site.ring[j] as XZ;
      const [cx, cz] = upper[j] as XZ;
      const [dx, dz] = upper[i] as XZ;
      site.b.quad([ax, top, az], [bx, top, bz], [cx, top + 7, cz], [dx, top + 7, dz], COLOR.copper);
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 20) return;
      // Columns standing just outside the front.
      const nx = -(bz - az) / length;
      const nz = (bx - ax) / length;
      for (let s = 4; s < length - 3; s += 6) {
        const x = ax + ((bx - ax) * s) / length + nx * 0.6;
        const z = az + ((bz - az) * s) / length + nz * 0.6;
        site.b.box(x, top * 0.5, z, 0.45, top * 0.38, 0.45, COLOR.cream);
      }
    });
    roof(site.b, [upper, ...site.holes], site.tris, top + 7, COLOR.roof);
  },
  "castle-clinton": (site) => {
    walls(site.b, site.ring, 0, 8, COLOR.brick);
    for (const hole of site.holes) walls(site.b, hole, 0, 8, COLOR.brick);
    roof(site.b, [site.ring, ...site.holes], site.tris, 8, shaded(COLOR.brick, 0.8));
  },
  "forty-wall": (site) => {
    const last = tiers(site, 2, COLOR.limestone, [
      [0.35, 1],
      [0.6, 0.78],
      [0.86, 0.58],
    ]);
    pyramid(site.b, last, site.height * 0.86, site.height * 1.05, COLOR.copper);
  },
  "seventy-pine": (site) => {
    const last = tiers(site, 2, COLOR.sandstone, [
      [0.5, 1],
      [0.7, 0.72],
      [0.84, 0.52],
      [0.92, 0.36],
    ]);
    pyramid(site.b, last, site.height * 0.92, site.height, COLOR.cream);
    spire(site.b, centroid(site.ring), 1.5, site.height * 0.96, site.height * 1.1);
  },
  "twenty-exchange": (site) => {
    const last = tiers(site, 2, COLOR.limestone, [
      [0.4, 1],
      [0.75, 0.7],
      [0.95, 0.5],
    ]);
    pyramid(site.b, last, site.height * 0.95, site.height, COLOR.roof);
  },
  woolworth: (site) => {
    const cream = mix(COLOR.whiteStone, COLOR.limestone, 0.4);
    block(site, 2, cream, site.height * 0.42);
    const at = centroid(site.ring);
    const half = radius(site.ring) * 0.34;
    const shaft = square(at, half);
    walls(
      site.b,
      shaft,
      site.height * 0.42,
      site.height * 0.78,
      cream,
      facade(2, site.height * 0.78),
    );
    const crown = square(at, half * 0.75);
    walls(
      site.b,
      crown,
      site.height * 0.78,
      site.height * 0.86,
      cream,
      facade(2, site.height * 0.86),
    );
    for (const p of shaft)
      spire(site.b, p, 1.6, site.height * 0.78, site.height * 0.87, COLOR.copper);
    pyramid(site.b, crown, site.height * 0.86, site.height, COLOR.copper);
  },
  /** Vertical folds that catch the sun one side and not the other. */
  "eight-spruce": (site) => {
    const folded: XZ[] = [];
    site.ring.forEach(([ax, az], i) => {
      const [bx, bz] = site.ring[(i + 1) % site.ring.length] as XZ;
      const length = Math.hypot(bx - ax, bz - az);
      folded.push([ax, az]);
      const parts = Math.min(8, Math.floor(length / 3));
      for (let k = 1; k < parts; k++) {
        const out = k % 2 === 1 ? 0.8 : 0;
        folded.push([
          ax + ((bx - ax) * k) / parts - ((bz - az) / length) * out,
          az + ((bz - az) * k) / parts + ((bx - ax) / length) * out,
        ]);
      }
    });
    const steel = mix(COLOR.whiteStone, COLOR.blueGlass, 0.35);
    walls(site.b, folded, 0, site.height, steel, facade(9, site.height));
    roof(site.b, [site.ring, ...site.holes], site.tris, site.height, COLOR.roof);
  },
};

/** Draws a hand-built landmark. False when there is none, so the ordinary path draws it. */
export function buildLandmark(
  b: Builder,
  name: string,
  ring: XZ[],
  tris: readonly number[],
  holes: XZ[][],
  height: number,
): boolean {
  const make = LANDMARKS[name];
  if (!make) return false;
  make({ b, ring, tris, holes, height });
  return true;
}
