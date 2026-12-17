export const EPS = 1e-9;

export interface Vec {
  x: number;
  y: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

/** Closest point to (px, py) on the segment a-b. */
export const closestOnSegment = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): Vec => {
  const ex = bx - ax;
  const ey = by - ay;
  const len2 = ex * ex + ey * ey;
  if (len2 < EPS) return { x: ax, y: ay };
  const t = clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1);
  return { x: ax + ex * t, y: ay + ey * t };
};
