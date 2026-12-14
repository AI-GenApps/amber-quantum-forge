import { clamp, closestOnSegment, EPS } from "./math";
import type { Body } from "./types";

/** Overlap between two bodies. The normal points from a to b; depth is how far they interpenetrate. */
export interface Contact {
  nx: number;
  ny: number;
  depth: number;
}

const flip = (contact: Contact | null): Contact | null =>
  contact ? { nx: 0 - contact.nx, ny: 0 - contact.ny, depth: contact.depth } : null;

/** Circle centre against a point or box surface; returns the normal from the surface to the circle. */
const fromPoint = (cx: number, cy: number, r: number, px: number, py: number): Contact | null => {
  const dx = cx - px;
  const dy = cy - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  const d = Math.sqrt(d2);
  if (d < EPS) return { nx: 0, ny: -1, depth: r };
  return { nx: dx / d, ny: dy / d, depth: r - d };
};

const circleVsCircle = (a: Body, b: Body): Contact | null => {
  if (a.shape.type !== "circle" || b.shape.type !== "circle") return null;
  return fromPoint(b.x, b.y, a.shape.r + b.shape.r, a.x, a.y);
};

/** Normal from the box to the circle. */
const circleVsBox = (circle: Body, box: Body): Contact | null => {
  if (circle.shape.type !== "circle" || box.shape.type !== "aabb") return null;
  const { r } = circle.shape;
  const { hw, hh } = box.shape;
  const px = clamp(circle.x, box.x - hw, box.x + hw);
  const py = clamp(circle.y, box.y - hh, box.y + hh);
  const inside = px === circle.x && py === circle.y;
  if (!inside) return fromPoint(circle.x, circle.y, r, px, py);
  // Centre is inside the box: leave through the nearest face.
  const toLeft = circle.x - (box.x - hw);
  const toRight = box.x + hw - circle.x;
  const toTop = circle.y - (box.y - hh);
  const toBottom = box.y + hh - circle.y;
  const nearest = Math.min(toLeft, toRight, toTop, toBottom);
  if (nearest === toLeft) return { nx: -1, ny: 0, depth: r + toLeft };
  if (nearest === toRight) return { nx: 1, ny: 0, depth: r + toRight };
  if (nearest === toTop) return { nx: 0, ny: -1, depth: r + toTop };
  return { nx: 0, ny: 1, depth: r + toBottom };
};

/** Normal from the segment to the circle. */
const circleVsSegment = (circle: Body, segment: Body): Contact | null => {
  if (circle.shape.type !== "circle" || segment.shape.type !== "segment") return null;
  const { ax, ay, bx, by } = segment.shape;
  const near = closestOnSegment(
    circle.x,
    circle.y,
    segment.x + ax,
    segment.y + ay,
    segment.x + bx,
    segment.y + by,
  );
  const hit = fromPoint(circle.x, circle.y, circle.shape.r, near.x, near.y);
  if (hit && hit.nx === 0 && hit.ny === -1 && hit.depth === circle.shape.r) {
    // Centre exactly on the wall: step out on the segment's left-hand normal.
    const ex = bx - ax;
    const ey = by - ay;
    const len = Math.hypot(ex, ey);
    if (len > EPS) return { nx: 0 - ey / len, ny: ex / len, depth: hit.depth };
  }
  return hit;
};

const boxVsBox = (a: Body, b: Body): Contact | null => {
  if (a.shape.type !== "aabb" || b.shape.type !== "aabb") return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const overlapX = a.shape.hw + b.shape.hw - Math.abs(dx);
  const overlapY = a.shape.hh + b.shape.hh - Math.abs(dy);
  if (overlapX <= 0 || overlapY <= 0) return null;
  if (overlapX < overlapY) return { nx: dx < 0 ? -1 : 1, ny: 0, depth: overlapX };
  return { nx: 0, ny: dy < 0 ? -1 : 1, depth: overlapY };
};

interface Axis {
  depth: number;
  /** +1 pushes the box along the axis, -1 against it. */
  sign: 1 | -1;
}

/** How far a box interval must move to clear a segment interval, and which way. Null when apart. */
const clearance = (boxMin: number, boxMax: number, segMin: number, segMax: number): Axis | null => {
  const against = boxMax - segMin;
  const along = segMax - boxMin;
  if (against <= 0 || along <= 0) return null;
  return against < along ? { depth: against, sign: -1 } : { depth: along, sign: 1 };
};

/** Normal from the segment to the box, by the separating-axis test on x, y and the segment normal. */
const boxVsSegment = (box: Body, segment: Body): Contact | null => {
  if (box.shape.type !== "aabb" || segment.shape.type !== "segment") return null;
  const { hw, hh } = box.shape;
  const ax = segment.x + segment.shape.ax;
  const ay = segment.y + segment.shape.ay;
  const bx = segment.x + segment.shape.bx;
  const by = segment.y + segment.shape.by;
  const onX = clearance(box.x - hw, box.x + hw, Math.min(ax, bx), Math.max(ax, bx));
  const onY = clearance(box.y - hh, box.y + hh, Math.min(ay, by), Math.max(ay, by));
  const len = Math.hypot(bx - ax, by - ay);
  if (!onX || !onY || len < EPS) return null;
  const nx = (ay - by) / len;
  const ny = (bx - ax) / len;
  const reach = hw * Math.abs(nx) + hh * Math.abs(ny);
  const side = (box.x - ax) * nx + (box.y - ay) * ny;
  const onN = clearance(side - reach, side + reach, 0, 0);
  if (!onN) return null;
  let best: Contact = { nx: onX.sign, ny: 0, depth: onX.depth };
  if (onY.depth < best.depth) best = { nx: 0, ny: onY.sign, depth: onY.depth };
  if (onN.depth < best.depth) best = { nx: nx * onN.sign, ny: ny * onN.sign, depth: onN.depth };
  return best;
};

/**
 * Narrow-phase test of two bodies, normal pointing from a to b. Supported pairs: circle-circle,
 * circle-box, circle-segment, box-box and box-segment. Segments never collide with segments.
 */
export const contactBetween = (a: Body, b: Body): Contact | null => {
  const ta = a.shape.type;
  const tb = b.shape.type;
  if (ta === "circle" && tb === "circle") return circleVsCircle(a, b);
  if (ta === "aabb" && tb === "aabb") return boxVsBox(a, b);
  if (ta === "circle" && tb === "aabb") return flip(circleVsBox(a, b));
  if (ta === "aabb" && tb === "circle") return circleVsBox(b, a);
  if (ta === "circle" && tb === "segment") return flip(circleVsSegment(a, b));
  if (ta === "segment" && tb === "circle") return circleVsSegment(b, a);
  if (ta === "aabb" && tb === "segment") return flip(boxVsSegment(a, b));
  if (ta === "segment" && tb === "aabb") return boxVsSegment(b, a);
  return null;
};

/** Both filters must accept the other body, and a pair of immovable bodies never interacts. */
export const canCollide = (a: Body, b: Body): boolean =>
  (a.invMass > 0 || b.invMass > 0) && (a.group & b.mask) !== 0 && (b.group & a.mask) !== 0;
