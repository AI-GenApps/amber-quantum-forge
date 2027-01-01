import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { rightOf, type Track } from "@city-racer/core";
import { type CityMap, CM, EDGE } from "@city-racer/core/map";
import { type Cells, cellBuilder, cellMeshes } from "./cells";
import { Builder, type P3 } from "./geometry";
import { unlit } from "./materials";
import { COLOR, type Rgb, rgb, shaded } from "./palette";
import type { Ground } from "./placing";

/** The barrier seen end on: metres out from the wall, and height. */
const PROFILE: readonly (readonly [number, number])[] = [
  [0.02, 0],
  [0.13, 0.3],
  [0.2, 1.05],
  [0.42, 1.05],
  [0.5, 0],
];

/** Race barriers and railings along the circuit walls, and a low edge where a building stands. */
export function buildBarriers(track: Track, cells: Cells): void {
  const { circuit } = track;
  for (const side of [1, -1] as const) {
    const edges = side === 1 ? circuit.rightEdge : circuit.leftEdge;
    // Where each sample's profile stands, shared by the pieces either side of it.
    const across = (i: number) => {
      const d = track.direction(i);
      const r = rightOf(d.x, d.z);
      const wall = track.wallPoint(i, side);
      return (out: number, y: number): P3 => [
        wall.x + r.x * side * out,
        y,
        wall.z + r.z * side * out,
      ];
    };
    for (let i = 0; i < track.count; i++) {
      const a = track.wallPoint(i, side);
      const c = track.wallPoint(i + 1, side);
      const length = Math.hypot(c.x - a.x, c.z - a.z);
      if (length < 0.05) continue;
      const dx = (c.x - a.x) / length;
      const dz = (c.z - a.z) / length;
      const out = rightOf(dx, dz);
      const b = cellBuilder(cells, a.x, a.z);
      const edge = edges[i];
      const from = across(i);
      const to = across(i + 1);
      if (edge === EDGE.barrier) {
        const color = i % 2 === 0 ? COLOR.barrierLight : COLOR.barrierHot;
        for (let k = 0; k + 1 < PROFILE.length; k++) {
          const [o0, y0] = PROFILE[k] as [number, number];
          const [o1, y1] = PROFILE[k + 1] as [number, number];
          // Outward from the middle of the profile.
          const lean = ((o0 + o1) / 2 - 0.26) * side * 3;
          const hint: P3 = [out.x * lean, y0 === y1 ? 1 : 0.15, out.z * lean];
          b.face(from(o0, y0), to(o0, y0), to(o1, y1), from(o1, y1), color, hint);
        }
        const ends: [typeof from, number][] = [];
        if (edges[track.wrapIndex(i - 1)] !== EDGE.barrier) ends.push([from, -1]);
        if (edges[track.wrapIndex(i + 1)] !== EDGE.barrier) ends.push([to, 1]);
        for (const [end, way] of ends)
          for (let k = 1; k + 1 < PROFILE.length; k += 2) {
            const p = (n: number) => end(...(PROFILE[n] as [number, number]));
            b.face(p(0), p(k), p(k + 1), p(Math.min(PROFILE.length - 1, k + 2)), color, [
              dx * way,
              0,
              dz * way,
            ]);
          }
      } else if (edge === EDGE.railing) {
        const mx = (a.x + c.x) / 2 + out.x * side * 0.15;
        const mz = (a.z + c.z) / 2 + out.z * side * 0.15;
        const px = a.x + out.x * side * 0.15;
        const pz = a.z + out.z * side * 0.15;
        b.post(px, pz, 0, 1.12, 0.09, 0.07, COLOR.ink);
        b.box(mx, 1.08, mz, 0.06, 0.05, length / 2, COLOR.cream, dx, dz);
        b.box(mx, 0.72, mz, 0.035, 0.035, length / 2, COLOR.ink, dx, dz);
        b.box(mx, 0.4, mz, 0.035, 0.035, length / 2, COLOR.ink, dx, dz);
      } else {
        const color = i % 2 === 0 ? shaded(COLOR.kerb, 0.85) : shaded(COLOR.kerb, 0.62);
        const lift = (p: typeof from) => [p(0, 0), p(0.04, 0.3), p(0.3, 0.3)] as const;
        const [a0, a1, a2] = lift(from);
        const [c0, c1, c2] = lift(to);
        b.face(a0, c0, c1, a1, color, [-out.x * side, 0.2, -out.z * side]);
        b.face(a1, c1, c2, a2, color, [0, 1, 0]);
      }
    }
  }
}

/** A corner sharper than this gets chevron boards. */
const TIGHT_RADIUS = 24;

/** The sample at the middle of each tight corner, and which way it turns (1 right, -1 left). */
export function tightCorners(track: Track): { index: number; turn: 1 | -1 }[] {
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

/** Board widths tried where buildings stand close, as half widths, widest first. */
const BOARD_HALVES = [1.4, 0.9, 0.6, 0.4];
/** Metres between a wall of the circuit and the near edge of a board. */
const BOARD_CLEAR = 0.3;
/** A board this near the camera is hidden as well. */
const BOARD_NEAR = 1.5;

type XZ = { x: number; z: number };

export interface Chevrons {
  mesh: Mesh;
  /** Hide any board that has come between the camera and the car. */
  clear(eye: XZ, car: XZ): void;
}

/** Which side of the line from `a` to `b` the point is on. */
const sideOf = (a: XZ, b: XZ, p: XZ) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);

function blocks(a: XZ, b: XZ, eye: XZ, car: XZ): boolean {
  if (sideOf(a, b, eye) * sideOf(a, b, car) < 0 && sideOf(eye, car, a) * sideOf(eye, car, b) < 0)
    return true;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(
    0,
    Math.min(1, ((eye.x - a.x) * dx + (eye.z - a.z) * dz) / (dx * dx + dz * dz)),
  );
  return Math.hypot(a.x + dx * t - eye.x, a.z + dz * t - eye.z) < BOARD_NEAR;
}

/** The two ends of a board wholly outside the walls and the buildings, or nothing without room. */
function boardPlace(track: Track, ground: Ground, along: number, outside: 1 | -1) {
  const p = track.at(along);
  const right = rightOf(p.tx, p.tz);
  const width = outside === 1 ? track.circuit.right : track.circuit.left;
  const wall =
    Math.max(width[p.index] as number, width[(p.index + 1) % track.count] as number) * CM;
  const point = (out: number): XZ => ({
    x: p.x + right.x * outside * out,
    z: p.z + right.z * outside * out,
  });
  for (const half of BOARD_HALVES)
    for (const gap of [BOARD_CLEAR, BOARD_CLEAR + 0.5]) {
      const from = wall + gap;
      const fits = [0, 0.25, 0.5, 0.75, 1].every((t) => {
        const q = point(from + t * half * 2);
        return ground.beside(q.x, q.z, 0.15) && ground.open(q.x, q.z, 0.15);
      });
      if (fits) return { p, right, half, middle: point(from + half) };
    }
  return undefined;
}

/** Orange boards with a cream arrow, outside each tight corner, from 60 m before it. */
export function buildChevrons(scene: Scene, track: Track, ground: Ground): Chevrons {
  const b = new Builder();
  const orange: Rgb = rgb("#E8532F");
  const boards: { from: number; to: number; a: XZ; c: XZ; hidden: boolean }[] = [];
  for (const { index, turn } of tightCorners(track)) {
    const apex = track.alongAt(index);
    const outside = turn === 1 ? -1 : 1;
    for (const before of [60, 40, 22, 6]) {
      const place = boardPlace(track, ground, apex - before, outside);
      if (!place) continue;
      const { p, right, half, middle } = place;
      const { x, z } = middle;
      const from = b.positions.length;
      // The board faces back down the road; `u` runs to the driver's right.
      const at = (u: number, v: number, near: number): P3 => [
        x + right.x * u - p.tx * near,
        v,
        z + right.z * u - p.tz * near,
      ];
      const back: P3 = [-p.tx, 0, -p.tz];
      const ahead: P3 = [p.tx, 0, p.tz];
      const panel = (w: number, y0: number, y1: number, near: number, color: Rgb, out: P3) =>
        b.face(at(-w, y0, near), at(w, y0, near), at(w, y1, near), at(-w, y1, near), color, out);
      panel(half, 0.82, 2.58, 0, COLOR.ink, back);
      panel(half, 0.82, 2.58, -0.02, shaded(COLOR.ink, 0.7), ahead);
      panel(half - 0.1, 0.92, 2.48, 0.02, orange, back);
      const narrow = half / 1.4;
      for (const u of [-0.75, 0.25]) {
        const tip = (u + (turn === 1 ? 0.75 : -0.25)) * narrow;
        const tail = (u + (turn === 1 ? 0.15 : 0.35)) * narrow;
        const shift = (turn === 1 ? -0.4 : 0.4) * narrow;
        const arm = (v: number) =>
          b.face(
            at(tail, v, 0.04),
            at(tip, 1.7, 0.04),
            at(tip + shift, 1.7, 0.04),
            at(tail + shift, v, 0.04),
            COLOR.cream,
            back,
          );
        arm(1.05);
        arm(2.35);
      }
      for (const u of [-1, 1]) {
        const post = at(u * half * 0.7, 0, -0.14);
        b.post(post[0], post[2], 0, 0.9, 0.08, 0.08, COLOR.ink);
      }
      const end = (u: number) => ({ x: x + right.x * u, z: z + right.z * u });
      boards.push({ from, to: b.positions.length, a: end(-half), c: end(half), hidden: false });
    }
  }
  const mesh = b.mesh("chevrons", scene, unlit(scene, "chevron"), true);
  const shown = [...b.positions];
  return {
    mesh,
    clear(eye, car) {
      let changed = false;
      for (const board of boards) {
        const hidden = blocks(board.a, board.c, eye, car);
        if (hidden === board.hidden) continue;
        board.hidden = hidden;
        changed = true;
        // A hidden board is squashed to a point under the road.
        for (let i = board.from; i < board.to; i++)
          b.positions[i] = hidden ? (i % 3 === 1 ? -5 : 0) : (shown[i] as number);
      }
      if (changed) mesh.updateVerticesData("position", b.positions);
    },
  };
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

/** The elevated highway: girders, cross beams and railings on round columns. Scenery only. */
export function buildViaducts(scene: Scene, map: CityMap, material: Material): Mesh[] {
  const cells: Cells = new Map();
  const steel = rgb("#6E8E7E");
  const dark = shaded(steel, 0.72);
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
      const at = (s: number, across: number, down: number): P3 => [
        ax + (cx - ax) * s + r.x * across,
        ay + (cy - ay) * s - down,
        az + (cz - az) * s + r.z * across,
      ];
      const strip = (x0: number, d0: number, x1: number, d1: number, color: Rgb, hint: P3) =>
        b.face(at(0, x0, d0), at(1, x0, d0), at(1, x1, d1), at(0, x1, d1), color, hint);
      strip(-half, -0.05, half, -0.05, shaded(COLOR.road, 1.2), [0, 1, 0]);
      strip(-half, 0.9, half, 0.9, shaded(steel, 0.55), [0, -1, 0]);
      for (const side of [-1, 1]) {
        const out: P3 = [r.x * side, 0, r.z * side];
        strip(side * half, -0.3, side * half, 0.9, steel, out);
        strip(side * half, 0.9, side * (half - 0.25), 1.15, dark, out);
        // Girders under the deck, and a rail on it.
        strip(side * half * 0.5, 0.9, side * half * 0.5, 1.6, dark, out);
        strip(side * half * 0.5, 0.9, side * half * 0.5, 1.6, dark, [-out[0], 0, -out[2]]);
        strip(side * half, -1.15, side * half, -1, COLOR.ink, out);
        strip(side * half, -1.15, side * half, -1, COLOR.ink, [-out[0], 0, -out[2]]);
        for (let s = 0; s < length; s += 3) {
          const p = at(s / length, side * half, 0);
          b.box(p[0], p[1] + 0.55, p[2], 0.05, 0.55, 0.05, COLOR.ink);
        }
      }
      // Cross beams every 6 m.
      for (let s = 2; s < length; s += 6) {
        const p = at(s / length, 0, 1.15);
        b.box(p[0], p[1], p[2], half - 0.2, 0.25, 0.2, dark, dx, dz);
      }
    }
    for (let i = 0; i + 1 < deck.pillars.length; i += 2) {
      const x = (deck.pillars[i] as number) * CM;
      const z = (deck.pillars[i + 1] as number) * CM;
      const top = deckHeight(heights, x, z);
      if (top < 1.5) continue;
      const b = cellBuilder(cells, x, z);
      b.post(x, z, 0, 0.35, 0.75, 0.7, dark, 8);
      b.post(x, z, 0.35, top - 2, 0.46, 0.4, steel, 8);
      b.post(x, z, top - 2, top - 1.6, 0.5, 0.78, dark, 8);
    }
  }
  return cellMeshes("viaduct", scene, cells, material);
}
