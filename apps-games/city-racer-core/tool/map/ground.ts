/** Land, water's edge and the flat surfaces drawn on the land. */
import type { SurfaceKind } from "../../src/map/format";
import { type Circuit, direction, wallLine } from "./circuit";
import {
  add,
  area,
  at,
  clipLine,
  dist,
  leftOf,
  lineLength,
  M,
  oriented,
  type Pt,
  type Ring,
  SegmentGrid,
  simplifyLine,
  simplifyRing,
  walk,
} from "./geom";
import type { Way } from "./input";
import {
  buffer,
  difference,
  flatten,
  grow,
  intersection,
  type Polygon,
  type Shape,
  union,
} from "./shapes";
import type { Street } from "./streets";

const MAX_GAP = 150 * M;
const KERB_REACH = 70 * M;

/** The coastline ways joined in order, bridging small gaps. Land is on the left. */
export function coastline(ways: readonly Way[]): Pt[] {
  const parts = ways.filter((w) => w.tags.natural === "coastline").map((w) => w.line);
  if (parts.length === 0) throw new Error("no coastline");
  const free = new Set(parts);
  const head = parts.find((p) =>
    parts.every((q) => q === p || dist(at(q, -1), at(p, 0)) > MAX_GAP),
  );
  let line = [...(head ?? at(parts, 0))];
  free.delete(head ?? at(parts, 0));
  while (free.size > 0) {
    const end = at(line, -1);
    let next: Pt[] | undefined;
    for (const p of free) if (!next || dist(end, at(p, 0)) < dist(end, at(next, 0))) next = p;
    if (!next || dist(end, at(next, 0)) > MAX_GAP) throw new Error("the coastline has a large gap");
    free.delete(next);
    line = [...line, ...(dist(end, at(next, 0)) === 0 ? next.slice(1) : next)];
  }
  return line;
}

const box = (min: Pt, max: Pt): Ring => [min, [max[0], min[1]], max, [min[0], max[1]]];

/** Land: the coastline closed through the north, clipped to the map. */
export function land(coast: Pt[], min: Pt, max: Pt): Polygon[] {
  const first = at(coast, 0);
  const last = at(coast, -1);
  const top = Math.max(first[1], last[1], max[1]);
  const ring: Ring = [...coast, [last[0], top], [first[0], top]];
  if (area(ring) <= 0) throw new Error("the coastline does not run with land on its left");
  return intersection([ring], [box(min, max)]);
}

export const shore = (coast: Pt[], min: Pt, max: Pt): Pt[][] =>
  clipLine(coast, min, max).map((part) => simplifyLine(part, 50));

const tidy = (list: Polygon[], tolerance: number): Shape =>
  flatten(list)
    .map((ring) => simplifyRing(ring, tolerance))
    .filter((ring) => Math.abs(area(ring)) > M * M);

export interface GroundInput {
  ways: readonly Way[];
  streets: Street[];
  land: Polygon[];
  /** Footprints as drawn, with their courtyards. */
  buildings: Shape;
  /** Footprint outlines only. */
  outlines: Ring[];
  circuit: Circuit;
  min: Pt;
  max: Pt;
}

/** The space between the two circuit walls. */
export const corridor = (circuit: Circuit): Polygon[] =>
  difference(
    [oriented(wallLine(circuit.line, circuit.right, -1), true)],
    [oriented(wallLine(circuit.line, circuit.left, 1), true)],
  );

export function surfaces(input: GroundInput): Record<SurfaceKind, Polygon[]> {
  const { buildings, outlines, circuit } = input;
  const ground = flatten(input.land);
  const widths = new Map<number, Pt[][]>();
  for (const { width, line } of input.streets) {
    const group = widths.get(width);
    if (group) group.push(line);
    else widths.set(width, [line]);
  }
  const streets = [...widths].flatMap(([width, lines]) => flatten(buffer(lines, width)));
  const race = flatten(corridor(circuit));
  const carriageway = tidy(union(streets, race), 50);
  const kept = flatten(difference(carriageway, flatten(grow(flatten(union(outlines)), 1.2 * M))));
  // Slivers left between footprints are not roads.
  const road = intersection(kept, ground).filter((p) => area(p.outer) > 8 * M * M);
  const roadShape = flatten(road);

  // The 0.3 m strip cannot be seen from far off, so it is drawn only near the circuit.
  const near = flatten(buffer([[...circuit.line, at(circuit.line, 0)]], 2 * KERB_REACH));
  const edge = flatten(difference(flatten(grow(roadShape, 0.3 * M)), [...roadShape, ...buildings]));
  const kerb = intersection(flatten(intersection(edge, ground)), near);
  const taken = flatten(union(roadShape, flatten(kerb)));
  const parks = input.ways
    .filter((w) => w.tags.leisure === "park")
    .map((w) => oriented(simplifyRing(w.line.slice(0, -1), 50), true));
  const park = difference(flatten(intersection(flatten(union(parks)), ground)), taken);
  // Paving and parks run under the buildings: cutting the footprints out would triple the mesh.
  const paving = difference(ground, flatten(union(taken, flatten(park))));

  return {
    road,
    kerb,
    paving,
    park,
    pier: piers(input),
    marking: markings(input, roadShape, race),
    shade: [],
  };
}

/** Mapped piers, plus an apron under any building that stands over water. */
function piers(input: GroundInput): Polygon[] {
  const mapped: Ring[] = [];
  const thin: Pt[][] = [];
  for (const { tags, line } of input.ways) {
    if (tags.man_made !== "pier") continue;
    const closed = line.length > 3 && dist(at(line, 0), at(line, -1)) === 0;
    if (closed) mapped.push(oriented(simplifyRing(line.slice(0, -1), 30), true));
    else thin.push(line);
  }
  const ground = flatten(input.land);
  const wet = input.outlines.filter((ring) => difference([ring], ground).length > 0);
  const aprons = wet.flatMap((ring) => flatten(grow([ring], 2 * M)));
  const all = flatten(union(mapped, flatten(buffer(thin, 4 * M)), aprons));
  const onMap = flatten(intersection(all, [box(input.min, input.max)]));
  return difference(onMap, ground).filter((p) => area(p.outer) > 2 * M * M);
}

/** A flat strip from `a` to `b`. */
function strip(a: Pt, b: Pt, width: number): Ring {
  const side = leftOf([(b[0] - a[0]) / (dist(a, b) || 1), (b[1] - a[1]) / (dist(a, b) || 1)]);
  return [
    add(a, side, -width / 2),
    add(b, side, -width / 2),
    add(b, side, width / 2),
    add(a, side, width / 2),
  ].map((p) => [Math.round(p[0]), Math.round(p[1])]);
}

/** Centre dashes, circuit edge lines, zebra crossings and the start line. */
function markings(input: GroundInput, road: Shape, race: Shape): Polygon[] {
  const { circuit } = input;
  const quads: Ring[] = [];
  const closed: Ring = [...circuit.line, at(circuit.line, 0)];
  const track = new SegmentGrid<null>();
  track.addRing(circuit.line, null);
  const length = lineLength(closed);

  for (const { p, d, s } of walk(closed, 10 * M, 5 * M)) {
    if (s < length - 3 * M) quads.push(strip(p, add(p, d, 3 * M), 15));
  }
  for (const side of [1, -1] as const) {
    const inset = (side === 1 ? circuit.left : circuit.right).map((w) => w - 0.6 * M);
    const edge = wallLine(circuit.line, inset, side);
    const ring = simplifyRing(edge, 35);
    for (let i = 0; i < ring.length; i++) quads.push(strip(at(ring, i), at(ring, i + 1), 15));
  }

  // Other streets: dashes near the circuit only, to keep the file small.
  const others: Ring[] = [];
  for (const street of input.streets) {
    for (const { p, d } of walk(street.line, 12 * M, 4 * M)) {
      const away = track.distance(p, 130 * M);
      if (away > 12 * M && away < 80 * M) others.push(strip(p, add(p, d, 3 * M), 15));
    }
  }

  // Crossings that reach into the circuit, drawn as bars along the direction of travel.
  for (const { tags, line } of input.ways) {
    if (tags.footway !== "crossing" || tags.crossing === "unmarked") continue;
    for (const { p, d } of walk(line, 1.4 * M, 0.7 * M)) {
      if (track.distance(p, 10 * M) < 9 * M) {
        const along = leftOf(d);
        quads.push(strip(add(p, along, -1.5 * M), add(p, along, 1.5 * M), 70));
      }
    }
  }

  const clipped = difference(flatten(intersection(flatten(union(others)), road)), race);
  const onRoad = intersection(flatten(union(quads)), road);
  return union(flatten(clipped), flatten(onRoad), startLine(circuit)).filter(
    (p) => area(p.outer) > 500,
  );
}

/** Two rows of alternate squares across the first sample. */
function startLine(circuit: Circuit): Shape {
  const p = at(circuit.line, 0);
  const d = direction(circuit.line, 0);
  const across = leftOf(d);
  const from = -at(circuit.right, 0);
  const width = at(circuit.left, 0) - from;
  const count = Math.round(width / M);
  const size = width / count;
  const squares: Ring[] = [];
  for (let row = 0; row < 2; row++) {
    for (let i = row; i < count; i += 2) {
      const corner = (along: number, side: number): Pt => {
        const q = add(add(p, d, along), across, side);
        return [Math.round(q[0]), Math.round(q[1])];
      };
      const a = (row - 1) * M;
      const s = from + i * size;
      squares.push(
        oriented(
          [corner(a, s), corner(a + M, s), corner(a + M, s + size), corner(a, s + size)],
          true,
        ),
      );
    }
  }
  return squares;
}
