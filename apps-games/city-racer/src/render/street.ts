import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, type Track } from "@city-racer/core";
import { type CityMap, CM, EDGE } from "@city-racer/core/map";
import { type Cells, cellBuilder, cellMeshes } from "./cells";
import { Builder } from "./geometry";
import { unlit } from "./materials";
import { COLOR, shaded } from "./palette";
import { scatter } from "./trees";

/** Race barriers and railings along the circuit walls, and a low edge where a building stands. */
export function buildBarriers(scene: Scene, track: Track, material: Material): Mesh[] {
  const cells: Cells = new Map();
  const { circuit } = track;
  for (const side of [1, -1] as const) {
    const edges = side === 1 ? circuit.rightEdge : circuit.leftEdge;
    for (let i = 0; i < track.count; i++) {
      const a = track.wallPoint(i, side);
      const c = track.wallPoint(i + 1, side);
      const length = Math.hypot(c.x - a.x, c.z - a.z);
      if (length < 0.05) continue;
      const dx = (c.x - a.x) / length;
      const dz = (c.z - a.z) / length;
      const out = rightOf(dx, dz);
      const push = (offset: number) => ({
        x: (a.x + c.x) / 2 + out.x * side * offset,
        z: (a.z + c.z) / 2 + out.z * side * offset,
      });
      const b = cellBuilder(cells, a.x, a.z);
      const edge = edges[i];
      if (edge === EDGE.barrier) {
        const at = push(0.25);
        const color = i % 2 === 0 ? COLOR.barrierLight : COLOR.barrierHot;
        b.box(at.x, 0.55, at.z, 0.25, 0.5, length / 2, color, dx, dz);
      } else if (edge === EDGE.railing) {
        const at = push(0.15);
        b.box(
          a.x + out.x * side * 0.15,
          0.55,
          a.z + out.z * side * 0.15,
          0.08,
          0.55,
          0.08,
          COLOR.ink,
        );
        b.box(at.x, 1.08, at.z, 0.07, 0.07, length / 2, COLOR.cream, dx, dz);
        b.box(at.x, 0.62, at.z, 0.05, 0.05, length / 2, COLOR.ink, dx, dz);
      } else {
        const at = push(0.15);
        const color = i % 2 === 0 ? shaded(COLOR.kerb, 0.9) : shaded(COLOR.ink, 1.6);
        b.box(at.x, 0.16, at.z, 0.15, 0.16, length / 2, color, dx, dz);
      }
    }
  }
  return cellMeshes("barriers", scene, cells, material);
}

export function buildLamps(scene: Scene, lamps: readonly number[]): Mesh {
  // Unlit posts and heads share one mesh, so all the lamps cost one draw.
  const lamp = new Builder();
  lamp.box(0, 2.6, 0, 0.1, 2.6, 0.1, COLOR.ink);
  lamp.box(0, 5.35, 0, 0.28, 0.2, 0.28, [1, 0.86, 0.55]);
  const mesh = lamp.mesh("lamps", scene, unlit(scene, "lamp"));
  const places: number[][] = [];
  for (let i = 0; i + 1 < lamps.length; i += 2)
    places.push([(lamps[i] as number) * CM, 0, (lamps[i + 1] as number) * CM]);
  scatter(mesh, places);
  return mesh;
}

/** A corner sharper than this gets chevron boards. */
const TIGHT_RADIUS = 24;

/** The sample at the middle of each tight corner, and which way it turns (1 right, -1 left). */
function tightCorners(track: Track): { index: number; turn: 1 | -1 }[] {
  const curve = Array.from({ length: track.count }, (_, i) => {
    const a = track.direction(i - 2);
    const c = track.direction(i + 2);
    const span = (track.alongAt(i + 2) - track.alongAt(i - 2) + track.length) % track.length;
    return (a.x * c.z - a.z * c.x) / (span || 1);
  });
  const corners: { index: number; turn: 1 | -1 }[] = [];
  const tight = (i: number) => Math.abs(curve[track.wrapIndex(i)] as number) > 1 / TIGHT_RADIUS;
  for (let i = 0; i < track.count; i++) {
    if (!tight(i) || tight(i - 1)) continue;
    let end = i;
    while (tight(end + 1) && end < i + track.count) end++;
    const index = track.wrapIndex((i + end) >> 1);
    corners.push({ index, turn: (curve[index] as number) > 0 ? 1 : -1 });
  }
  return corners;
}

/** Orange boards with a cream arrow, outside each tight corner, from 60 m before it. */
export function buildChevrons(scene: Scene, track: Track): Mesh {
  const b = new Builder();
  for (const { index, turn } of tightCorners(track)) {
    const apex = track.alongAt(index);
    const outside = turn === 1 ? -1 : 1;
    for (const before of [60, 40, 22, 6]) {
      const p = track.at(apex - before);
      const right = rightOf(p.tx, p.tz);
      const width = outside === 1 ? track.circuit.right : track.circuit.left;
      const reach = (width[p.index] as number) * CM - 0.1;
      const x = p.x + right.x * outside * reach;
      const z = p.z + right.z * outside * reach;
      // The board faces back down the road; `u` runs to the driver's right.
      const at = (u: number, v: number, near: number): [number, number, number] => [
        x + right.x * u - p.tx * near,
        v,
        z + right.z * u - p.tz * near,
      ];
      b.quad(
        at(-1.3, 0.9, 0),
        at(1.3, 0.9, 0),
        at(1.3, 2.5, 0),
        at(-1.3, 2.5, 0),
        COLOR.barrierHot,
      );
      for (const u of [-0.75, 0.25]) {
        const tip = u + (turn === 1 ? 0.75 : -0.25);
        const tail = u + (turn === 1 ? 0.15 : 0.35);
        const pts: [number, number][] = [
          [tail, 1.05],
          [tip, 1.7],
          [tail, 2.35],
        ];
        const shift = (turn === 1 ? -0.4 : 0.4) * 1;
        const [lo, mid, hi] = pts as [[number, number], [number, number], [number, number]];
        const quad = (a: [number, number], c: [number, number]) => {
          const points = [a, c, [c[0] + shift, c[1]] as const, [a[0] + shift, a[1]] as const].map(
            ([pu, pv]) => at(pu, pv, 0.04),
          );
          const [q0, q1, q2, q3] = points as [
            [number, number, number],
            [number, number, number],
            [number, number, number],
            [number, number, number],
          ];
          b.quad(q0, q1, q2, q3, COLOR.cream);
          b.quad(q3, q2, q1, q0, COLOR.cream);
        };
        quad(lo, mid);
        quad(mid, hi);
      }
      for (const u of [-1, 1]) {
        const post = at(u, 0.45, -0.1);
        b.box(post[0], 0.45, post[2], 0.07, 0.45, 0.07, COLOR.ink);
      }
    }
  }
  const mesh = b.mesh("chevrons", scene, unlit(scene, "chevron"));
  return mesh;
}

/** The deck's height over a point, between the two ends of the stretch nearest to it. */
function deckHeight(line: readonly [number, number, number][], x: number, z: number): number {
  let top = 0;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay, az] = line[i] as [number, number, number];
    const [cx, cy, cz] = line[i + 1] as [number, number, number];
    const dx = cx - ax;
    const dz = cz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (d < best) {
      best = d;
      top = ay + (cy - ay) * t;
    }
  }
  return top;
}

/** The elevated highway: a deck with edge beams on pillars. Scenery only. */
export function buildViaducts(scene: Scene, map: CityMap, material: Material): Mesh[] {
  const cells: Cells = new Map();
  for (const deck of map.decks) {
    const half = (deck.width * CM) / 2;
    const heights: [number, number, number][] = [];
    for (let i = 0; i + 2 < deck.line.length; i += 3)
      heights.push([
        (deck.line[i] as number) * CM,
        (deck.line[i + 1] as number) * CM,
        (deck.line[i + 2] as number) * CM,
      ]);
    for (let i = 0; i + 1 < heights.length; i++) {
      const [ax, ay, az] = heights[i] as [number, number, number];
      const [cx, cy, cz] = heights[i + 1] as [number, number, number];
      const length = Math.hypot(cx - ax, cz - az);
      if (length < 0.05) continue;
      const dx = (cx - ax) / length;
      const dz = (cz - az) / length;
      const r = rightOf(dx, dz);
      const b = cellBuilder(cells, ax, az);
      const at = (end: 0 | 1, across: number, down: number): [number, number, number] => [
        (end ? cx : ax) + r.x * across,
        (end ? cy : ay) - down,
        (end ? cz : az) + r.z * across,
      ];
      b.quad(
        at(0, -half, 0),
        at(0, half, 0),
        at(1, half, 0),
        at(1, -half, 0),
        shaded(COLOR.road, 1.2),
      );
      b.quad(
        at(0, half, 1.4),
        at(0, -half, 1.4),
        at(1, -half, 1.4),
        at(1, half, 1.4),
        shaded(COLOR.steel, 1.25),
      );
      b.quad(at(1, half, 1.4), at(1, half, -0.6), at(0, half, -0.6), at(0, half, 1.4), COLOR.steel);
      b.quad(
        at(0, -half, 1.4),
        at(0, -half, -0.6),
        at(1, -half, -0.6),
        at(1, -half, 1.4),
        COLOR.steel,
      );
    }
    for (let i = 0; i + 1 < deck.pillars.length; i += 2) {
      const x = (deck.pillars[i] as number) * CM;
      const z = (deck.pillars[i + 1] as number) * CM;
      const top = deckHeight(heights, x, z);
      if (top < 1.5) continue;
      cellBuilder(cells, x, z).box(
        x,
        (top - 1.4) / 2,
        z,
        0.45,
        (top - 1.4) / 2,
        0.45,
        shaded(COLOR.steel, 0.8),
      );
    }
  }
  return cellMeshes("viaduct", scene, cells, material);
}
