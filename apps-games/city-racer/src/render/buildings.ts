import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CM, type MapBuilding } from "@city-racer/core/map";
import { type Cells, cellBuilder, cellMeshes } from "./cells";
import type { Builder, Facade } from "./geometry";
import { buildLandmark } from "./landmarks";
import { COLOR, type Rgb, shaded } from "./palette";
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

/** Every building, merged by 200 m cell so far cells can be left out. */
export function buildBuildings(
  scene: Scene,
  buildings: readonly MapBuilding[],
  material: Material,
): Mesh[] {
  const cells: Cells = new Map();
  buildings.forEach((building, index) => {
    const ring = toMetres(building.ring, CM);
    const middle = centroid(ring);
    const builder = cellBuilder(cells, middle[0], middle[1]);
    buildOne(builder, building, ring, (index * 0.6180339) % 1);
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
  const color = shaded(STYLE_COLORS[style] ?? COLOR.limestone, 0.92 + seed * 0.16);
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
  }
}
