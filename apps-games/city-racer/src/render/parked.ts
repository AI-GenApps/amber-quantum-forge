import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, TRAFFIC_KINDS, type Track } from "@city-racer/core";
import { cityMaterial } from "./cityPlugin";
import { random } from "./noise";
import type { Ground } from "./placing";
import { type Place, type Spread, spread } from "./spread";
import { TRAFFIC_PAINT, trafficModels } from "./vehicleModels";

const COUNT = 70;
const OUT = [2.6, 3.4, 4.6];

/** Vehicles standing beyond the barriers, along the kerb and down the shut side streets. */
export function buildParked(
  scene: Scene,
  track: Track,
  ground: Ground,
): { meshes: Mesh[]; spreads: Spread[] } {
  const next = random(57);
  const places = new Map(TRAFFIC_KINDS.map((k) => [k, [] as Place[]]));
  const taken: { x: number; z: number }[] = [];
  const order = [
    "saloon",
    "taxi",
    "saloon",
    "van",
    "saloon",
    "taxi",
    "truck",
    "saloon",
    "van",
  ] as const;
  for (let i = 0; i < track.count * 2 && taken.length < COUNT; i++) {
    const p = track.at((i * 61.8) % track.length);
    const side = i % 2 === 0 ? 1 : -1;
    const wall = track.wallPoint(p.index, side);
    const r = rightOf(p.tx, p.tz);
    const kind = order[taken.length % order.length] as (typeof order)[number];
    for (const out of OUT) {
      const x = wall.x + r.x * side * out;
      const z = wall.z + r.z * side * out;
      // Along the street, or nose-in where a side street leaves.
      const across = next() < 0.25;
      const dx = across ? r.x : p.tx;
      const dz = across ? r.z : p.tz;
      const half = kind === "truck" ? 3.4 : 2.6;
      const ends = [-half, 0, half].map((s) => ({ x: x + dx * s, z: z + dz * s }));
      if (
        !ends.every(
          (e) =>
            ground.beside(e.x, e.z, 1.1) &&
            ground.open(e.x, e.z, 1.4) &&
            ground.on(e.x, e.z, "paving", "kerb", "pier", "road"),
        ) ||
        taken.some((t) => Math.hypot(t.x - x, t.z - z) < 7)
      )
        continue;
      taken.push({ x, z });
      const paints = TRAFFIC_PAINT[kind];
      const color = paints[Math.floor(next() * paints.length)] as readonly number[];
      places.get(kind)?.push({
        x,
        z,
        turn: Math.atan2(dx, dz) + (next() < 0.5 ? Math.PI : 0),
        data: [...color, 0],
      });
      break;
    }
  }
  const material = cityMaterial(scene, "parked", "paint");
  const models = trafficModels();
  const meshes: Mesh[] = [];
  const spreads: Spread[] = [];
  for (const kind of TRAFFIC_KINDS) {
    const list = places.get(kind) as Place[];
    if (list.length === 0) continue;
    const mesh = models[kind].far.mesh(`parked-${kind}`, scene, material);
    meshes.push(mesh);
    spreads.push(spread([{ mesh, from: 0, to: 1500 }], list, "cityPaint"));
  }
  return { meshes, spreads };
}
