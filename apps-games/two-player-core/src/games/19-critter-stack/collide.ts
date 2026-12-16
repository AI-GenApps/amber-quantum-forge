import type { Vec } from "./types";

/** A body as the collider sees it: a circle (radius above 0) or a convex outline in the world. */
export interface Shape {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly verts: readonly Vec[];
}

/** One touching point. The normal points from the first shape to the second. */
export interface ContactPoint {
  readonly x: number;
  readonly y: number;
  readonly nx: number;
  readonly ny: number;
  /** Negative when the shapes overlap, positive when they are still apart by a small margin. */
  readonly sep: number;
}

/** Shapes closer than this still produce contacts, so a fast piece is stopped before it sinks in. */
export const CONTACT_MARGIN = 0.1;

const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;

/** Outward unit normal of edge i of a counter-clockwise outline. */
const edgeNormal = (verts: readonly Vec[], i: number): Vec => {
  const a = verts[i] as Vec;
  const b = verts[(i + 1) % verts.length] as Vec;
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const length = Math.hypot(ex, ey) || 1;
  return { x: ey / length, y: -ex / length };
};

interface Separation {
  readonly edge: number;
  readonly value: number;
}

/** The face of `a` that `b` pokes through least: the largest gap over all faces of `a`. */
const maxSeparation = (a: readonly Vec[], b: readonly Vec[]): Separation => {
  let best: Separation = { edge: 0, value: Number.NEGATIVE_INFINITY };
  a.forEach((vertex, i) => {
    const n = edgeNormal(a, i);
    let gap = Number.POSITIVE_INFINITY;
    for (const p of b) gap = Math.min(gap, dot(n, { x: p.x - vertex.x, y: p.y - vertex.y }));
    if (gap > best.value) best = { edge: i, value: gap };
  });
  return best;
};

const clipSegment = (points: readonly Vec[], normal: Vec, offset: number): readonly Vec[] => {
  const [p, q] = points as [Vec, Vec];
  const dp = dot(normal, p) - offset;
  const dq = dot(normal, q) - offset;
  const out: Vec[] = [];
  if (dp <= 0) out.push(p);
  if (dq <= 0) out.push(q);
  if (dp * dq < 0) {
    const t = dp / (dp - dq);
    out.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) });
  }
  return out;
};

const polygonContacts = (a: Shape, b: Shape): ContactPoint[] => {
  const sa = maxSeparation(a.verts, b.verts);
  if (sa.value > CONTACT_MARGIN) return [];
  const sb = maxSeparation(b.verts, a.verts);
  if (sb.value > CONTACT_MARGIN) return [];
  const flip = sb.value > sa.value + 0.001;
  const ref = flip ? b.verts : a.verts;
  const inc = flip ? a.verts : b.verts;
  const refEdge = flip ? sb.edge : sa.edge;
  const n = edgeNormal(ref, refEdge);
  // The incident edge is the one on the other outline that faces the reference face most.
  let incEdge = 0;
  let minDot = Number.POSITIVE_INFINITY;
  inc.forEach((_, i) => {
    const d = dot(n, edgeNormal(inc, i));
    if (d < minDot) {
      minDot = d;
      incEdge = i;
    }
  });
  const v1 = ref[refEdge] as Vec;
  const v2 = ref[(refEdge + 1) % ref.length] as Vec;
  const tangent = { x: v2.x - v1.x, y: v2.y - v1.y };
  const length = Math.hypot(tangent.x, tangent.y) || 1;
  const t = { x: tangent.x / length, y: tangent.y / length };
  let clipped = clipSegment(
    [inc[incEdge] as Vec, inc[(incEdge + 1) % inc.length] as Vec],
    { x: -t.x, y: -t.y },
    -dot(t, v1),
  );
  if (clipped.length < 2) return [];
  clipped = clipSegment(clipped, t, dot(t, v2));
  if (clipped.length < 2) return [];
  const contacts: ContactPoint[] = [];
  const sign = flip ? -1 : 1;
  for (const p of clipped) {
    const sep = dot(n, { x: p.x - v1.x, y: p.y - v1.y });
    if (sep <= CONTACT_MARGIN) {
      contacts.push({
        x: p.x - n.x * sep * 0.5,
        y: p.y - n.y * sep * 0.5,
        nx: n.x * sign,
        ny: n.y * sign,
        sep,
      });
    }
  }
  return contacts;
};

/** A circle against a convex outline; the normal points from the outline to the circle. */
const circleOnPolygon = (c: Shape, poly: Shape): ContactPoint[] => {
  const verts = poly.verts;
  let best = Number.NEGATIVE_INFINITY;
  let face = 0;
  verts.forEach((v, i) => {
    const s = dot(edgeNormal(verts, i), { x: c.x - v.x, y: c.y - v.y });
    if (s > best) {
      best = s;
      face = i;
    }
  });
  if (best > c.radius + CONTACT_MARGIN) return [];
  const v1 = verts[face] as Vec;
  const v2 = verts[(face + 1) % verts.length] as Vec;
  const n = edgeNormal(verts, face);
  const u1 = (c.x - v1.x) * (v2.x - v1.x) + (c.y - v1.y) * (v2.y - v1.y);
  const u2 = (c.x - v2.x) * (v1.x - v2.x) + (c.y - v2.y) * (v1.y - v2.y);
  const corner = best >= 0 ? (u1 <= 0 ? v1 : u2 <= 0 ? v2 : null) : null;
  if (corner) {
    const dx = c.x - corner.x;
    const dy = c.y - corner.y;
    const distance = Math.hypot(dx, dy);
    if (distance > c.radius + CONTACT_MARGIN) return [];
    const nx = distance > 0 ? dx / distance : n.x;
    const ny = distance > 0 ? dy / distance : n.y;
    return [{ x: corner.x, y: corner.y, nx, ny, sep: distance - c.radius }];
  }
  return [
    {
      x: c.x - n.x * best,
      y: c.y - n.y * best,
      nx: n.x,
      ny: n.y,
      sep: best - c.radius,
    },
  ];
};

const circleContacts = (a: Shape, b: Shape): ContactPoint[] => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const sep = distance - a.radius - b.radius;
  if (sep > CONTACT_MARGIN) return [];
  const nx = distance > 0 ? dx / distance : 0;
  const ny = distance > 0 ? dy / distance : 1;
  return [{ x: a.x + nx * a.radius, y: a.y + ny * a.radius, nx, ny, sep }];
};

/** Contact points between two shapes, normals pointing from `a` to `b`. */
export const collide = (a: Shape, b: Shape): ContactPoint[] => {
  if (a.radius > 0 && b.radius > 0) return circleContacts(a, b);
  if (a.radius > 0) {
    return circleOnPolygon(a, b).map((c) => ({ ...c, nx: -c.nx, ny: -c.ny }));
  }
  if (b.radius > 0) return circleOnPolygon(b, a);
  return polygonContacts(a, b);
};
