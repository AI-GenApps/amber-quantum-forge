import { HULLS, type HullId } from "@web-games/two-player-core/games/19-critter-stack";

interface Pt {
  readonly x: number;
  readonly y: number;
}

/**
 * The hull outline pulled inwards by `inset` units (every edge moves in by the same amount), as an
 * SVG path. Stroked with a round join and a width of twice the inset, it is the hull exactly, with
 * soft corners. A circle has no outline here: draw it with its radius.
 */
export const insetPath = (hull: HullId, inset: number): string => {
  const verts: readonly Pt[] = HULLS[hull].verts;
  const count = verts.length;
  const points = verts.map((v, i) => {
    const before = verts[(i + count - 1) % count] as Pt;
    const after = verts[(i + 1) % count] as Pt;
    const inward = (a: Pt, b: Pt): Pt => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      return { x: -dy / length, y: dx / length };
    };
    const n1 = inward(before, v);
    const n2 = inward(v, after);
    const k = inset / (1 + n1.x * n2.x + n1.y * n2.y);
    return { x: v.x + (n1.x + n2.x) * k, y: v.y + (n1.y + n2.y) * k };
  });
  return `${points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(" ")}Z`;
};

/** Half the extent of a hull's outline in each direction, for placing faces. */
export const extent = (
  hull: HullId,
): { readonly hw: number; readonly top: number; readonly bottom: number } => {
  const shape = HULLS[hull];
  if (shape.radius > 0) return { hw: shape.radius, top: -shape.radius, bottom: shape.radius };
  const xs = shape.verts.map((v) => v.x);
  const ys = shape.verts.map((v) => v.y);
  return { hw: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};
