/** Polygon boolean operations (Clipper) and triangulation (earcut). */
import { createRequire } from "node:module";
import type * as Clipper from "clipper-lib";
import earcut from "earcut";
import type { FlatMesh } from "../../src/map/format";
import { area, at, type Pt, type Ring } from "./geom";

const lib = createRequire(import.meta.url)("clipper-lib") as typeof Clipper;

/** An outer ring (anticlockwise) and its holes (clockwise). */
export interface Polygon {
  outer: Ring;
  holes: Ring[];
}

/** Any set of rings filled by the non-zero rule: outers anticlockwise, holes clockwise. */
export type Shape = Ring[];

const toPath = (ring: readonly Pt[]) => ring.map(([x, n]) => ({ X: x, Y: n }));

function run(type: Clipper.ClipType, subject: Shape, clip: Shape): Clipper.PolyTree {
  const clipper = new lib.Clipper();
  if (subject.length > 0) clipper.AddPaths(subject.map(toPath), lib.PolyType.ptSubject, true);
  if (clip.length > 0) clipper.AddPaths(clip.map(toPath), lib.PolyType.ptClip, true);
  const tree = new lib.PolyTree();
  clipper.Execute(type, tree, lib.PolyFillType.pftNonZero, lib.PolyFillType.pftNonZero);
  return tree;
}

function polygons(tree: Clipper.PolyTree): Polygon[] {
  const out: Polygon[] = [];
  const ring = (node: Clipper.PolyNode): Ring =>
    node.Contour().map((p) => [Math.round(p.X), Math.round(p.Y)]);
  const visit = (outer: Clipper.PolyNode) => {
    const holes = outer.Childs();
    out.push({ outer: ring(outer), holes: holes.map(ring) });
    for (const hole of holes) for (const island of hole.Childs()) visit(island);
  };
  for (const node of tree.Childs()) visit(node);
  return out;
}

export const flatten = (list: readonly Polygon[]): Shape =>
  list.flatMap((p) => [p.outer, ...p.holes]);

export const union = (...shapes: Shape[]): Polygon[] =>
  polygons(run(lib.ClipType.ctUnion, shapes.flat(), []));

export const difference = (subject: Shape, clip: Shape): Polygon[] =>
  polygons(run(lib.ClipType.ctDifference, subject, clip));

export const intersection = (subject: Shape, clip: Shape): Polygon[] =>
  polygons(run(lib.ClipType.ctIntersection, subject, clip));

function offset(paths: Shape, delta: number, round: boolean, closed: boolean): Polygon[] {
  const clipper = new lib.ClipperOffset(2, 45);
  clipper.AddPaths(
    paths.map(toPath),
    round ? lib.JoinType.jtRound : lib.JoinType.jtMiter,
    closed ? lib.EndType.etClosedPolygon : lib.EndType.etOpenRound,
  );
  const tree = new lib.PolyTree();
  clipper.Execute(tree, delta);
  return polygons(tree);
}

/** Grows (or shrinks) a shape, with sharp corners so that few points are added. */
export const grow = (shape: Shape, delta: number): Polygon[] => offset(shape, delta, false, true);

/** The area within half a width of open lines, with round joins and ends. */
export const buffer = (lines: Pt[][], width: number): Polygon[] =>
  offset(lines, width / 2, true, false);

export const shapeArea = (list: readonly Polygon[]): number =>
  flatten(list).reduce((sum, ring) => sum + area(ring), 0);

/** Indices into the outer ring followed by each hole, every triangle anticlockwise. */
export function triangulate(outer: Ring, holes: Ring[]): number[] {
  const points = [...outer];
  const starts: number[] = [];
  for (const hole of holes) {
    starts.push(points.length);
    points.push(...hole);
  }
  const indices = earcut(points.flat(), starts);
  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const [a = 0, b = 0, c = 0] = indices.slice(i, i + 3);
    const size = area([at(points, a), at(points, b), at(points, c)]);
    if (size > 0) out.push(a, b, c);
    else if (size < 0) out.push(a, c, b);
  }
  return out;
}

/** Whether the triangles add up to the polygon. Earcut loses that where a ring touches itself. */
function fits({ outer, holes }: Polygon, indices: number[]): boolean {
  const points = [outer, ...holes].flat();
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3)
    sum += area(indices.slice(i, i + 3).map((v) => at(points, v)));
  const wanted = holes.reduce((total, hole) => total + area(hole), area(outer));
  return Math.abs(sum - wanted) <= 10_000;
}

/**
 * A polygon with its triangles. One that will not triangulate cleanly is shrunk by a few
 * centimetres, which pulls its touching points apart.
 */
function clean(polygon: Polygon): { polygon: Polygon; indices: number[] }[] {
  for (const shrink of [0, 1, 3, 8]) {
    const parts = shrink === 0 ? [polygon] : grow(flatten([polygon]), -shrink);
    const out = parts.map((p) => ({ polygon: p, indices: triangulate(p.outer, p.holes) }));
    if (out.every((o) => fits(o.polygon, o.indices))) return out;
  }
  throw new Error(`cannot triangulate the ground near ${polygon.outer[0]}`);
}

/** One mesh for a set of polygons, sharing equal vertices. Still in [x, north]. */
export function mesh(list: readonly Polygon[]): FlatMesh {
  const out: FlatMesh = { xz: [], tri: [] };
  const seen = new Map<string, number>();
  for (const { polygon, indices } of list.flatMap(clean)) {
    const points = [polygon.outer, ...polygon.holes].flat();
    for (const i of indices) {
      const [x, n] = at(points, i);
      const key = `${x},${n}`;
      let index = seen.get(key);
      if (index === undefined) {
        index = out.xz.length / 2;
        out.xz.push(x, n);
        seen.set(key, index);
      }
      out.tri.push(index);
    }
  }
  return out;
}
