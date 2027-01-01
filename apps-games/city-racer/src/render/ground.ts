import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, type Track } from "@city-racer/core";
import { type CityMap, CM, type SurfaceKind } from "@city-racer/core/map";
import { cityMaterial } from "./cityPlugin";
import { Builder, type P3 } from "./geometry";
import { unlit } from "./materials";
import { COLOR, type Rgb, rgb } from "./palette";
import { toMetres, type XZ } from "./shapes";
import { tightCorners } from "./street";

/** `id` tells the shader which surface a point is. */
const SURFACES: Record<
  Exclude<SurfaceKind, "marking" | "shade">,
  { color: Rgb; height: number; id: number }
> = {
  road: { color: COLOR.road, height: 0, id: 0.1 },
  paving: { color: COLOR.paving, height: 0.05, id: 0.2 },
  kerb: { color: COLOR.kerb, height: 0.05, id: 0.3 },
  park: { color: COLOR.park, height: 0.05, id: 0.4 },
  pier: { color: COLOR.pier, height: 0.05, id: 0.5 },
};
const KERB_TOP = 0.14;
const WATER_LEVEL = -1.6;

type Corner = readonly [number, number];

const corners = (xz: readonly number[], tri: readonly number[], i: number): Corner[] =>
  [0, 1, 2].map((k) => {
    const v = tri[i + k] as number;
    return [(xz[v * 2] as number) * CM, (xz[v * 2 + 1] as number) * CM] as const;
  });

/** The flat ground, kerbs and sea wall as one mesh, and the painted markings as another. */
export function buildGround(scene: Scene, map: CityMap, track: Track): Mesh[] {
  const material = cityMaterial(scene, "ground", "ground");
  const marking = cityMaterial(scene, "marking", "ground");
  marking.zOffset = -2;

  const solid = new Builder();
  for (const [kind, surface] of Object.entries(SURFACES) as [
    keyof typeof SURFACES,
    (typeof SURFACES)["road"],
  ][]) {
    const { xz, tri } = map.surfaces[kind];
    // A kerb away from the track is a real step, with a face down to the road.
    const raised: Corner[][] = [];
    for (let i = 0; i + 2 < tri.length; i += 3) {
      const at = corners(xz, tri, i);
      let height = surface.height;
      if (
        kind === "kerb" &&
        at.every(([x, z]) => {
          const p = track.locate(x, z);
          return p.offset > p.right + 0.4 || p.offset < -p.left - 0.4;
        })
      ) {
        height = KERB_TOP;
        raised.push(at);
      }
      const [p, q, r] = at.map(([x, z]) => [x, height, z] as const) as [P3, P3, P3];
      solid.tri(p, q, r, surface.color, undefined, undefined, surface.id);
    }
    for (const [a, b] of outline(raised)) {
      solid.wall(a[0], a[1], b[0], b[1], 0, KERB_TOP, COLOR.kerb, undefined, 0.3);
      solid.wall(b[0], b[1], a[0], a[1], 0, KERB_TOP, COLOR.kerb, undefined, 0.3);
    }
  }
  const foam = new Builder();
  for (const line of map.shore) {
    const points: XZ[] = toMetres(line, CM);
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az] = points[i] as XZ;
      const [bx, bz] = points[i + 1] as XZ;
      solid.wall(ax, az, bx, bz, WATER_LEVEL - 0.5, 0.05, rgb("#8F7F78"), undefined, 0.6);
      const length = Math.hypot(bx - ax, bz - az) || 1;
      // Land is on the left, so the water is to the right.
      const out = rightOf((bx - ax) / length, (bz - az) / length);
      const y = WATER_LEVEL + 0.06;
      foam.face(
        [ax, y, az],
        [bx, y, bz],
        [bx + out.x * 0.7, y, bz + out.z * 0.7],
        [ax + out.x * 0.7, y, az + out.z * 0.7],
        rgb("#E8D9CF"),
        [0, 1, 0],
      );
    }
  }

  const markings = new Builder();
  const { xz, tri } = map.surfaces.marking;
  for (let i = 0; i + 2 < tri.length; i += 3) {
    const [p, q, r] = corners(xz, tri, i).map(([x, z]) => [x, 0.015, z] as const) as [P3, P3, P3];
    markings.tri(p, q, r, COLOR.marking);
  }
  arrows(markings, track);
  drains(markings, track);

  const meshes = [
    solid.mesh("ground", scene, material),
    markings.mesh("marking", scene, marking),
    foam.mesh("foam", scene, cityMaterial(scene, "foam")),
    tyreMarks(scene, track),
  ];
  for (const mesh of meshes) mesh.freezeWorldMatrix();
  return meshes;
}

/** Edges that belong to only one of the triangles. */
function outline(triangles: readonly Corner[][]): [Corner, Corner][] {
  const seen = new Map<string, [Corner, Corner] | null>();
  for (const t of triangles) {
    for (let i = 0; i < 3; i++) {
      const a = t[i] as Corner;
      const b = t[(i + 1) % 3] as Corner;
      const key = [`${a[0]},${a[1]}`, `${b[0]},${b[1]}`].sort().join("|");
      seen.set(key, seen.has(key) ? null : [a, b]);
    }
  }
  return [...seen.values()].filter((edge) => edge !== null);
}

/** A point `across` metres right of the line, `along` metres round the lap. */
function onTrack(track: Track, along: number, across: number, y: number): P3 {
  const p = track.at(along);
  const r = rightOf(p.tx, p.tz);
  return [p.x + r.x * across, y, p.z + r.z * across];
}

/** Turn arrows on the road before each tight corner. */
function arrows(b: Builder, track: Track): void {
  for (const { index, turn } of tightCorners(track)) {
    const start = track.alongAt(index) - 48;
    const at = (across: number, along: number) => onTrack(track, start + along, across, 0.017);
    const up: P3 = [0, 1, 0];
    b.face(at(-0.18, 0), at(0.18, 0), at(0.18, 3), at(-0.18, 3), COLOR.marking, up);
    const bend = (v: number) => v * turn;
    b.face(
      at(bend(-0.18), 3),
      at(bend(0.9), 3),
      at(bend(0.9), 3.4),
      at(bend(-0.18), 3.4),
      COLOR.marking,
      up,
    );
    b.face(
      at(bend(0.9), 2.6),
      at(bend(1.7), 3.2),
      at(bend(1.7), 3.2),
      at(bend(0.9), 3.8),
      COLOR.marking,
      up,
    );
  }
}

/** Manhole covers, set to one side of the line. */
function drains(b: Builder, track: Track): void {
  const dark = rgb("#4E464A");
  for (let i = 0; i < 60; i++) {
    const along = (i + 0.4) * (track.length / 60);
    const across = ((i * 37) % 11) * 0.7 - 3.5;
    const centre = onTrack(track, along, across, 0.012);
    const rim = (k: number): P3 => [
      centre[0] + Math.cos((k * Math.PI) / 4) * 0.42,
      0.012,
      centre[2] - Math.sin((k * Math.PI) / 4) * 0.42,
    ];
    for (let k = 0; k < 8; k++) b.tri(centre, rim(k), rim(k + 1), dark);
  }
}

/** Darker tyre lanes along the circuit, and skid marks going into the tight corners. */
function tyreMarks(scene: Scene, track: Track): Mesh {
  const b = new Builder();
  const black = rgb("#121014");
  const up: P3 = [0, 1, 0];
  const strip = (
    from: number,
    to: number,
    across: number,
    drift: number,
    half: number,
    alpha: number,
  ) => {
    const steps = Math.max(1, Math.ceil((to - from) / 4));
    for (let i = 0; i < steps; i++) {
      const a = from + ((to - from) * i) / steps;
      const c = from + ((to - from) * (i + 1)) / steps;
      const x = across + drift * (i / steps) ** 2;
      const z = across + drift * ((i + 1) / steps) ** 2;
      // A soft edge: clear at both sides, darkest in the middle.
      for (const side of [-1, 1]) {
        const first = b.positions.length / 3;
        b.face(
          onTrack(track, a, x, 0.008),
          onTrack(track, c, z, 0.008),
          onTrack(track, c, z + side * half, 0.008),
          onTrack(track, a, x + side * half, 0.008),
          black,
          up,
        );
        for (let v = first; v < b.positions.length / 3; v++) {
          const px = b.positions[v * 3] as number;
          const pz = b.positions[v * 3 + 2] as number;
          const inner = [onTrack(track, a, x, 0), onTrack(track, c, z, 0)].some(
            (p) => Math.abs(p[0] - px) < 1e-6 && Math.abs(p[2] - pz) < 1e-6,
          );
          b.colors[v * 4 + 3] = inner ? alpha : 0;
        }
      }
    }
  };
  for (const across of [-0.8, 0.8]) strip(0, track.length, across, 0, 0.5, 0.17);
  tightCorners(track).forEach(({ index, turn }, n) => {
    const apex = track.alongAt(index);
    for (const wheel of [-0.75, 0.75]) {
      const start = wheel + ((n % 3) - 1) * 0.9;
      strip(apex - 34 - (n % 2) * 8, apex + 6, start, turn * 1.8, 0.17, 0.55);
    }
  });
  const material = unlit(scene, "tyre-marks");
  material.disableDepthWrite = true;
  material.zOffset = -4;
  const mesh = b.mesh("tyre-marks", scene, material);
  mesh.hasVertexAlpha = true;
  return mesh;
}

export function buildWater(scene: Scene): Mesh {
  const material = cityMaterial(scene, "water", "water");
  material.disableLighting = true;
  const mesh = CreateGround("water", { width: 3600, height: 3600 }, scene);
  mesh.position.y = WATER_LEVEL;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  return mesh;
}
