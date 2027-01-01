import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, type Track } from "@city-racer/core";
import { type CityMap, CM, EDGE } from "@city-racer/core/map";
import { type Cells, cellBuilder } from "./cells";
import { Builder, type P3 } from "./geometry";
import { glow, unlit } from "./materials";
import { random } from "./noise";
import { COLOR, type Rgb, rgb, shaded } from "./palette";
import type { Ground } from "./placing";

const STEEL = rgb("#2C2F45");
const PLATES = [rgb("#2E5E9E"), rgb("#2F7A5A"), rgb("#E9E0CE")] as const;
const LAMP_GLOW = rgb("#FFC874");

/** What stands along the street, baked into the barriers' cells so it costs no draw of its own. */
export function buildFurniture(
  scene: Scene,
  map: CityMap,
  track: Track,
  ground: Ground,
  cells: Cells,
): Mesh[] {
  const lit = new Builder();
  const pools = new Builder();
  lamps(map, track, cells, lit, pools);
  signals(track, ground, cells, lit);
  signs(track, ground, cells);
  kerbside(track, ground, cells);
  bunting(track, cells);
  boats(track, ground, cells, lit);
  const pool = glow(scene, "light-pool");
  const light = pools.mesh("light-pools", scene, pool);
  light.hasVertexAlpha = true;
  return [lit.mesh("lamp-lights", scene, unlit(scene, "lamp-light")), light];
}

/** A disc on the ground that fades to nothing at its rim. */
export function pool(
  b: Builder,
  x: number,
  y: number,
  z: number,
  radius: number,
  color: Rgb,
  alpha: number,
  depth = radius,
): void {
  const rim = (i: number): P3 => [
    x + Math.cos((i * Math.PI) / 6) * radius,
    y,
    z - Math.sin((i * Math.PI) / 6) * depth,
  ];
  for (let i = 0; i < 12; i++) {
    const first = b.positions.length / 3;
    b.tri([x, y, z], rim(i), rim(i + 1), color, undefined, undefined, 0);
    b.colors[first * 4 + 3] = alpha;
  }
}

function lamps(map: CityMap, track: Track, cells: Cells, lit: Builder, pools: Builder): void {
  for (let i = 0; i + 1 < map.lamps.length; i += 2) {
    const x = (map.lamps[i] as number) * CM;
    const z = (map.lamps[i + 1] as number) * CM;
    const at = track.locate(x, z);
    // The arm reaches toward the road.
    const r = rightOf(at.tx, at.tz);
    const way = at.offset > 0 ? -1 : 1;
    const dx = r.x * way;
    const dz = r.z * way;
    const b = cellBuilder(cells, x, z);
    b.post(x, z, 0, 0.5, 0.2, 0.16, STEEL);
    b.post(x, z, 0.5, 5.6, 0.11, 0.07, STEEL);
    b.box(x + dx * 0.7, 5.6, z + dz * 0.7, 0.05, 0.05, 0.75, STEEL, dx, dz);
    const hx = x + dx * 1.45;
    const hz = z + dz * 1.45;
    b.box(hx, 5.56, hz, 0.2, 0.1, 0.34, STEEL, dx, dz);
    lit.box(hx, 5.42, hz, 0.14, 0.05, 0.24, [1, 0.9, 0.62], dx, dz);
    pool(pools, hx, 0.09, hz, 4.2, LAMP_GLOW, 0.2);
    pool(pools, hx, 5.4, hz, 0.75, LAMP_GLOW, 0.45);
  }
}

/** A mast arm with a signal head where a side street is shut off. */
function signals(track: Track, ground: Ground, cells: Cells, lit: Builder): void {
  let placed = 0;
  let last = -99;
  for (let i = 0; i < track.count && placed < 24; i++) {
    for (const side of [1, -1] as const) {
      const edges = side === 1 ? track.circuit.rightEdge : track.circuit.leftEdge;
      const here = edges[i] === EDGE.barrier;
      const before = edges[track.wrapIndex(i - 1)] === EDGE.barrier;
      if (here === before || i - last < 4) continue;
      const d = track.direction(i);
      const r = rightOf(d.x, d.z);
      const wall = track.wallPoint(i, side);
      const x = wall.x + r.x * side * 1.1;
      const z = wall.z + r.z * side * 1.1;
      if (!ground.open(x, z, 0.5) || !ground.beside(x, z, 0.6)) continue;
      last = i;
      placed++;
      const b = cellBuilder(cells, x, z);
      b.post(x, z, 0, 0.4, 0.22, 0.18, STEEL);
      b.post(x, z, 0.4, 6.4, 0.12, 0.09, STEEL);
      const reach = 3.4;
      const hx = x - r.x * side * reach;
      const hz = z - r.z * side * reach;
      b.box(
        (x + hx) / 2,
        6.25,
        (z + hz) / 2,
        0.06,
        0.06,
        reach / 2,
        STEEL,
        -r.x * side,
        -r.z * side,
      );
      b.box(hx, 5.65, hz, 0.22, 0.6, 0.2, rgb("#E0A22C"), r.x, r.z);
      const green = placed % 2 === 0;
      for (let k = 0; k < 3; k++) {
        const y = 6.03 - k * 0.38;
        const on = green ? k === 2 : k === 0;
        const color: Rgb = on ? (green ? [0.3, 1, 0.6] : [1, 0.25, 0.18]) : [0.12, 0.1, 0.12];
        // Faces the cars coming.
        lit.box(hx - d.x * 0.22, y, hz - d.z * 0.22, 0.12, 0.12, 0.02, color, d.x, d.z);
      }
    }
  }
}

/** Places beside the road on paving, clear of walls, `count` of them spread round the lap. */
function beside(
  track: Track,
  ground: Ground,
  count: number,
  seed: number,
  use: (x: number, z: number, d: { x: number; z: number }, n: number, side: 1 | -1) => void,
): void {
  const next = random(seed);
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 4; tries++) {
      const p = track.at((i + next()) * (track.length / count));
      const side = next() < 0.5 ? 1 : -1;
      const wall = track.wallPoint(p.index, side);
      const r = rightOf(p.tx, p.tz);
      const out = 1.2 + next() * 2.3;
      const x = wall.x + r.x * side * out;
      const z = wall.z + r.z * side * out;
      if (
        !ground.beside(x, z, 0.9) ||
        !ground.open(x, z, 0.7) ||
        !ground.on(x, z, "paving", "kerb", "pier")
      )
        continue;
      use(x, z, { x: p.tx, z: p.tz }, i, side);
      break;
    }
  }
}

function signs(track: Track, ground: Ground, cells: Cells): void {
  beside(track, ground, 60, 23, (x, z, d, n) => {
    const b = cellBuilder(cells, x, z);
    const color = PLATES[n % PLATES.length] as Rgb;
    const mark = n % PLATES.length === 2 ? COLOR.ink : COLOR.cream;
    b.post(x, z, 0, 2.9, 0.05, 0.05, STEEL, 5);
    const r = rightOf(d.x, d.z);
    b.box(x, 2.65, z, 0.48, 0.3, 0.03, color, d.x, d.z);
    const at = (u: number, v: number): P3 => [
      x + r.x * u - d.x * 0.05,
      v,
      z + r.z * u - d.z * 0.05,
    ];
    const back: P3 = [-d.x, 0, -d.z];
    const way = n % 2 === 0 ? 1 : -1;
    b.face(
      at(-0.28 * way, 2.61),
      at(0.08 * way, 2.61),
      at(0.08 * way, 2.69),
      at(-0.28 * way, 2.69),
      mark,
      back,
    );
    b.face(
      at(0.05 * way, 2.5),
      at(0.32 * way, 2.65),
      at(0.32 * way, 2.65),
      at(0.05 * way, 2.8),
      mark,
      back,
    );
  });
}

/** Hydrants, bins, bollards, benches and planters. */
function kerbside(track: Track, ground: Ground, cells: Cells): void {
  beside(track, ground, 260, 31, (x, z, d, n) => {
    const b = cellBuilder(cells, x, z);
    const kind = n % 5;
    if (kind === 0) {
      const red = rgb("#C4362B");
      b.post(x, z, 0, 0.55, 0.17, 0.14, red);
      b.post(x, z, 0.55, 0.75, 0.2, 0.06, red);
      b.box(x, 0.42, z, 0.27, 0.07, 0.07, shaded(red, 0.85), d.x, d.z);
    } else if (kind === 1) {
      b.post(x, z, 0, 0.9, 0.27, 0.33, rgb("#33564A"));
      b.post(x, z, 0.9, 1.0, 0.36, 0.3, STEEL);
    } else if (kind === 2) {
      for (const s of [-0.9, 0, 0.9]) {
        b.post(x + d.x * s, z + d.z * s, 0, 0.8, 0.1, 0.09, STEEL);
        b.post(x + d.x * s, z + d.z * s, 0.8, 0.95, 0.14, 0.04, rgb("#C9A86A"));
      }
    } else if (kind === 3) {
      const wood = rgb("#9A6441");
      const r = rightOf(d.x, d.z);
      b.box(x, 0.45, z, 0.25, 0.05, 0.9, wood, d.x, d.z);
      b.box(x + r.x * 0.24, 0.78, z + r.z * 0.24, 0.04, 0.2, 0.9, wood, d.x, d.z);
      for (const s of [-0.75, 0.75])
        b.box(x + d.x * s, 0.22, z + d.z * s, 0.24, 0.22, 0.05, STEEL, d.x, d.z);
    } else {
      b.box(x, 0.32, z, 0.45, 0.32, 0.8, rgb("#B8A394"), d.x, d.z);
      for (let k = -1; k <= 1; k++) {
        const cx = x + d.x * k * 0.5;
        const cz = z + d.z * k * 0.5;
        b.post(cx, cz, 0.6, 0.95, 0.38, 0.22, k === 0 ? rgb("#5C7A3A") : rgb("#7E9448"), 7);
        b.post(cx, cz, 0.9, 1.1, 0.2, 0.05, rgb("#8FA348"), 7);
      }
    }
  });
}

/** Coloured bunting and blank banner boards on the barriers by the start. */
function bunting(track: Track, cells: Cells): void {
  const colors = [rgb("#E24A2E"), rgb("#F2C14E"), rgb("#2F8C8A"), rgb("#F4E6CC")];
  const line = track.alongAt(track.circuit.checkpoints[0] ?? 0);
  for (let n = 0; n < 12; n++) {
    const p = track.at(line + 14 + Math.floor(n / 2) * 11);
    const side = n % 2 === 0 ? 1 : -1;
    const wall = track.wallPoint(p.index, side);
    const r = rightOf(p.tx, p.tz);
    const x = wall.x + r.x * side * 0.75;
    const z = wall.z + r.z * side * 0.75;
    const b = cellBuilder(cells, x, z);
    for (const end of [-2.4, 2.4])
      b.post(x + p.tx * end, z + p.tz * end, 0, 3.1, 0.06, 0.05, STEEL, 5);
    const at = (s: number, y: number): P3 => [x + p.tx * s, y, z + p.tz * s];
    for (let k = 0; k < 8; k++) {
      const s = -2.4 + k * 0.6;
      const color = colors[(k + n) % colors.length] as Rgb;
      for (const way of [-1, 1] as const)
        b.face(at(s, 3.05), at(s + 0.52, 3.05), at(s + 0.26, 2.6), at(s + 0.26, 2.6), color, [
          r.x * way,
          0,
          r.z * way,
        ]);
    }
    const banner = colors[n % 3] as Rgb;
    b.box(x, 1.75, z, 0.04, 0.48, 2.2, banner, p.tx, p.tz);
    b.box(
      x - r.x * side * 0.05,
      1.75,
      z - r.z * side * 0.05,
      0.01,
      0.09,
      1.9,
      COLOR.cream,
      p.tx,
      p.tz,
    );
  }
}

/** Two ferries and six moored boats out on the water, lights on. */
function boats(track: Track, ground: Ground, cells: Cells, lit: Builder): void {
  const next = random(41);
  let placed = 0;
  for (let i = 0; i < track.count * 3 && placed < 8; i++) {
    const p = track.point(i * 7);
    const angle = next() * Math.PI * 2;
    const far = 60 + next() * 130;
    const x = p.x + Math.cos(angle) * far;
    const z = p.z + Math.sin(angle) * far;
    const size = placed < 2 ? 2.6 : 1;
    const clear = [
      [0, 0],
      [14, 0],
      [-14, 0],
      [0, 14],
      [0, -14],
    ].every(([dx, dz]) => !ground.land(x + (dx as number) * size, z + (dz as number) * size));
    if (!clear) continue;
    placed++;
    const b = cellBuilder(cells, x, z);
    const dx = Math.cos(next() * 6);
    const dz = Math.sqrt(1 - dx * dx);
    const hull = placed <= 2 ? rgb("#E2764A") : rgb("#E9E0CE");
    b.box(x, -1.1, z, 1.7 * size, 0.7 * size, 5 * size, hull, dx, dz);
    b.box(x, -1.1 + 1.1 * size, z, 1.2 * size, 0.45 * size, 2.6 * size, rgb("#F4EBDD"), dx, dz);
    b.post(x, z, -1.1 + 1.5 * size, -1.1 + 3.4 * size, 0.1, 0.05, STEEL, 4);
    for (let k = -2; k <= 2; k++)
      lit.box(
        x + dx * k * size + dz * 1.22 * size,
        -1.1 + 1.15 * size,
        z + dz * k * size - dx * 1.22 * size,
        0.03,
        0.12 * size,
        0.25 * size,
        [1, 0.85, 0.5],
        dx,
        dz,
      );
  }
}
