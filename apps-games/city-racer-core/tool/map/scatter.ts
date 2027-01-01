/** Trees and lamps. They are decoration placed by rule, not surveyed positions. */
import { EDGE, type EdgeKind } from "../../src/map/format";
import { type Circuit, direction, wallLine } from "./circuit";
import { add, at, inRing, leftOf, M, type Pt, SegmentGrid, walk } from "./geom";
import type { Polygon } from "./shapes";
import type { Street } from "./streets";

const MAX_TREES = 700;

/** A stable value from 0 to 1 for a pair of numbers. */
function noise(a: number, b: number, salt: number): number {
  let h = Math.imul(a ^ Math.imul(b, 0x27d4eb2d), 0x165667b1) ^ salt;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

const inside = (p: Pt, list: Polygon[]) =>
  list.some(({ outer, holes }) => inRing(p, outer) && !holes.some((h) => inRing(p, h)));

function edgesOf(list: Polygon[]): SegmentGrid<null> {
  const grid = new SegmentGrid<null>();
  for (const { outer, holes } of list)
    for (const ring of [outer, ...holes]) grid.addRing(ring, null);
  return grid;
}

export interface Tree {
  p: Pt;
  /** Percent. */
  size: number;
}

export interface TreeInput {
  park: Polygon[];
  paving: Polygon[];
  streets: Street[];
  walls: SegmentGrid<unknown>;
  corridor: Polygon[];
}

export function trees(input: TreeInput): Tree[] {
  const parkEdge = edgesOf(input.park);
  const pavingEdge = edgesOf(input.paving);
  const raceEdge = edgesOf(input.corridor);
  const offTrack = (p: Pt) => !inside(p, input.corridor) && raceEdge.distance(p, 2 * M) >= M;
  const spots: Pt[] = [];

  const spacing = 11 * M;
  for (const { outer } of input.park) {
    const xs = outer.map((p) => p[0]);
    const ns = outer.map((p) => p[1]);
    const range = (values: number[]) => {
      const from = Math.ceil(Math.min(...values) / spacing);
      const to = Math.floor(Math.max(...values) / spacing);
      return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
    };
    for (const i of range(xs)) {
      for (const j of range(ns)) {
        const p: Pt = [
          Math.round(i * spacing + (noise(i, j, 1) - 0.5) * 6 * M),
          Math.round(j * spacing + (noise(i, j, 2) - 0.5) * 6 * M),
        ];
        if (
          inside(p, input.park) &&
          parkEdge.distance(p, 3 * M) >= 2 * M &&
          input.walls.distance(p, 4 * M) >= 3 * M &&
          offTrack(p)
        )
          spots.push(p);
      }
    }
  }

  for (const street of input.streets) {
    for (const { p, d } of walk(street.line, 14 * M, 7 * M)) {
      for (const side of [1, -1]) {
        const q = add(p, leftOf(d), side * (street.width / 2 + 2.8 * M));
        const spot: Pt = [Math.round(q[0]), Math.round(q[1])];
        if (
          inside(spot, input.paving) &&
          pavingEdge.distance(spot, 3 * M) >= 2.5 * M &&
          offTrack(spot) &&
          spots.every((s) => Math.hypot(s[0] - spot[0], s[1] - spot[1]) > 7 * M)
        )
          spots.push(spot);
      }
    }
  }

  // Thin evenly when there are too many.
  const keep = Math.min(1, MAX_TREES / spots.length);
  return spots
    .filter((_, i) => Math.floor((i + 1) * keep) > Math.floor(i * keep))
    .map((p) => ({ p, size: 80 + Math.floor(noise(p[0], p[1], 3) * 46) }));
}

export function lamps(
  circuit: Circuit,
  leftEdge: EdgeKind[],
  rightEdge: EdgeKind[],
  clear: (p: Pt) => boolean,
): Pt[] {
  const sides = [
    { side: 1, edge: leftEdge, width: circuit.left },
    { side: -1, edge: rightEdge, width: circuit.right },
  ] as const;
  // Every eighth sample is every 32 m.
  const every = 8;
  const out: Pt[] = [];
  for (let i = 0, turn = 0; i + every / 2 < circuit.line.length; i += every, turn++) {
    const { side, edge, width } = sides[turn % 2 === 0 ? 0 : 1];
    if (at(edge, i) === EDGE.building) continue;
    const wall = at(wallLine(circuit.line, width, side), i);
    const q = add(wall, leftOf(direction(circuit.line, i)), side * 0.8 * M);
    const p: Pt = [Math.round(q[0]), Math.round(q[1])];
    if (clear(p)) out.push(p);
  }
  return out;
}
