import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Track } from "@city-racer/core";
import { CM, type MapBuilding } from "@city-racer/core/map";
import { type Cells, cellBuilder, cellMeshes } from "./cells";
import type { Builder, Facade } from "./geometry";
import { buildLandmark } from "./landmarks";
import { COLOR, type Rgb, rgb, shaded } from "./palette";
import { centroid, inside, roof, scaled, toMetres, walls, type XZ } from "./shapes";

const STYLE_COLORS: readonly Rgb[] = [
  COLOR.brick,
  COLOR.sandstone,
  COLOR.limestone,
  COLOR.whiteStone,
  COLOR.bronze,
  COLOR.blueGlass,
  COLOR.teal,
  COLOR.darkBrick,
];

/** Pre-war towers taller than this step back twice. */
const SETBACK_HEIGHT = 90;

/** Metres from the line within which buildings get ledges and awnings that stick out. */
const NEAR_TRACK = 40;

/** Warm, cool and weathered casts, so neighbours in one material differ. */
const TINTS: readonly Rgb[] = [
  [1, 1, 1],
  [1.1, 0.97, 0.86],
  [0.88, 0.95, 1.06],
  [1.04, 0.9, 0.8],
  [0.82, 0.83, 0.82],
];

/** Styles swapped in where a row would repeat: brick and glass, or glass alone for towers. */
const LOW_STYLES = [0, 7, 6] as const;
const TALL_STYLES = [5, 6] as const;
const NEIGHBOUR = 35;

/**
 * The height of a ground floor and whether it is a stone lobby rather than shops. The facade shader
 * works out the same from the same seed.
 */
function groundFloor(seed: number): { height: number; lobby: boolean } {
  const key = Math.round(seed * 251);
  return { height: 4.2 + (key % 4) * 0.4, lobby: key % 7 < 2 };
}

/** Where a building has two neighbours in its own style, give it another. */
function restyled(buildings: readonly MapBuilding[]): MapBuilding[] {
  const middles = buildings.map((b) => centroid(toMetres(b.ring, CM)));
  const out = [...buildings];
  buildings.forEach((building, i) => {
    if (building.landmark) return;
    const [x, z] = middles[i] as XZ;
    const same = out.filter((other, j) => {
      const [ox, oz] = middles[j] as XZ;
      return j !== i && other.style === building.style && Math.hypot(ox - x, oz - z) < NEIGHBOUR;
    });
    if (same.length < 2) return;
    const choices: readonly number[] = building.height * CM < 60 ? LOW_STYLES : TALL_STYLES;
    const others = choices.filter((style) => style !== building.style);
    out[i] = { ...building, style: others[i % others.length] as number };
  });
  return out;
}

const AWNINGS = [rgb("#B23A2E"), rgb("#2C5B66"), rgb("#D9B26A"), rgb("#4A3552")];

/** Every building, merged by 200 m cell so far cells can be left out. */
export function buildBuildings(
  scene: Scene,
  buildings: readonly MapBuilding[],
  material: Material,
  track: Track,
  beacons: Builder,
): Mesh[] {
  const cells: Cells = new Map();
  restyled(buildings).forEach((building, index) => {
    const ring = toMetres(building.ring, CM);
    const middle = centroid(ring);
    const builder = cellBuilder(cells, middle[0], middle[1]);
    const seed = (index * 0.6180339) % 1;
    buildOne(builder, building, ring, seed);
    ledges(builder, building, ring, seed, track);
    if (building.height * CM > 150) mast(builder, beacons, middle, building.height * CM);
  });
  return cellMeshes("buildings", scene, cells, material);
}

function buildOne(builder: Builder, building: MapBuilding, ring: XZ[], seed: number): void {
  const holes = (building.holes ?? []).map((h) => toMetres(h, CM));
  const { height, style } = building;
  const meters = height * CM;
  if (
    building.landmark &&
    buildLandmark(builder, building.landmark, ring, building.roof, holes, meters)
  )
    return;
  const base = STYLE_COLORS[style] ?? COLOR.limestone;
  const tint = TINTS[Math.floor(seed * 37) % TINTS.length] as Rgb;
  const color = shaded(
    [base[0] * tint[0], base[1] * tint[1], base[2] * tint[2]],
    0.86 + seed * 0.26,
  );
  const facade: Facade = { style, top: meters, seed };

  const tiers =
    style <= 2 && meters > SETBACK_HEIGHT && holes.length === 0 ? setbacks(ring) : undefined;
  if (tiers) {
    const levels = [0, meters * 0.6, meters * 0.82, meters];
    [ring, ...tiers].forEach((tier, i) => {
      const from = levels[i] as number;
      const to = levels[i + 1] as number;
      walls(builder, tier, from, to, color, { ...facade, top: to });
      roof(builder, [tier], building.roof, to, COLOR.roof);
    });
    return;
  }
  walls(builder, ring, 0, meters, color, facade);
  for (const hole of holes) walls(builder, hole, 0, meters, color, facade);
  roof(builder, [ring, ...holes], building.roof, meters, shaded(COLOR.roof, 0.85 + seed * 0.3));
  roofClutter(builder, ring, meters, seed);
  parapet(builder, ring, meters, color);
}

/** A low wall round the edge of the roof. */
function parapet(builder: Builder, ring: readonly XZ[], height: number, color: Rgb): void {
  walls(builder, ring, height, height + 0.9, shaded(color, 0.9));
  walls(builder, [...ring].reverse(), height, height + 0.9, shaded(color, 0.6));
}

function mast(builder: Builder, beacons: Builder, [x, z]: XZ, height: number): void {
  builder.box(x, height + 9, z, 0.25, 9, 0.25, COLOR.ink);
  beacons.box(x, height + 18.4, z, 0.5, 0.5, 0.5, [1, 0.2, 0.15]);
}

/** Cornice, string course, plinth and awnings on the walls that face the track. */
function ledges(
  builder: Builder,
  building: MapBuilding,
  ring: readonly XZ[],
  seed: number,
  track: Track,
): void {
  const height = building.height * CM;
  const masonry = building.style <= 3 || building.style === 7;
  const stone = shaded(masonry ? COLOR.limestone : COLOR.steel, masonry ? 0.8 : 0.55);
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length] as XZ;
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 3) return;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const at = track.locate(mx, mz);
    const p = track.point(at.index);
    if (Math.hypot(p.x - mx, p.z - mz) > NEAR_TRACK) return;
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    // A wall faces to this side of its direction.
    const nx = -dz;
    const nz = dx;
    const slab = (y: number, half: number, deep: number, color: Rgb) =>
      builder.box(
        mx + (nx * deep) / 2,
        y,
        mz + (nz * deep) / 2,
        deep / 2,
        half,
        length / 2,
        color,
        dx,
        dz,
      );
    slab(0.35, 0.35, 0.15, shaded(stone, 0.6));
    const floor = groundFloor(seed);
    if (height > 8) slab(floor.height + 0.15, 0.14, 0.2, stone);
    if (masonry && height > 8) slab(height - 0.35, 0.3, 0.35, stone);
    const bays = floor.lobby ? 0 : Math.floor(length / 5);
    const eaves = floor.height - 1.05;
    for (let bay = 0; bay < bays; bay++) {
      const tone = Math.sin((seed + bay * 0.37 + i * 0.71) * 91.7) * 0.5 + 0.5;
      if (tone < 0.68 || height < 6) continue;
      const color = AWNINGS[Math.floor(tone * 97) % AWNINGS.length] as Rgb;
      const point = (along: number, out: number, y: number): [number, number, number] => [
        ax + dx * along + nx * out,
        y,
        az + dz * along + nz * out,
      ];
      const from = bay * 5 + 0.45;
      const to = bay * 5 + 4.55;
      builder.face(
        point(from, 0, eaves),
        point(to, 0, eaves),
        point(to, 1.2, eaves - 0.7),
        point(from, 1.2, eaves - 0.7),
        color,
        [nx, 1, nz],
      );
      builder.face(
        point(from, 0, eaves - 0.01),
        point(to, 0, eaves - 0.01),
        point(to, 1.2, eaves - 0.71),
        point(from, 1.2, eaves - 0.71),
        shaded(color, 0.55),
        [-nx, -1, -nz],
      );
      builder.face(
        point(from, 1.2, eaves - 0.7),
        point(to, 1.2, eaves - 0.7),
        point(to, 1.2, eaves - 0.97),
        point(from, 1.2, eaves - 0.97),
        shaded(color, 0.85),
        [nx, 0, nz],
      );
    }
  });
}

/** Two smaller rings, or nothing when the footprint is too bent for them to stay inside it. */
function setbacks(ring: XZ[]): XZ[][] | undefined {
  const tiers = [scaled(ring, 0.86), scaled(ring, 0.7)];
  return tiers.every((tier) => tier.every((p) => inside(ring, p))) ? tiers : undefined;
}

/** A plant room or a water tank. */
function roofClutter(builder: Builder, ring: XZ[], height: number, seed: number): void {
  const [x, z] = centroid(ring);
  if (!inside(ring, [x, z]) || height < 10 || seed < 0.25) return;
  const room = Math.min(...ring.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  if (room < 5) return;
  if (seed > 0.7 && height < 70) {
    builder.box(x, height + 1.2, z, 0.2, 1.2, 0.2, COLOR.trunk);
    builder.box(x, height + 4, z, 2, 1.7, 2, COLOR.pier);
    builder.box(x, height + 6, z, 1.2, 0.5, 1.2, COLOR.trunk);
  } else {
    builder.box(x, height + 1.5, z, room * 0.35, 1.5, room * 0.3, shaded(COLOR.roof, 1.15));
    builder.box(
      x + room * 0.4,
      height + 0.8,
      z - room * 0.35,
      room * 0.18,
      0.8,
      room * 0.16,
      COLOR.roof,
    );
  }
}
