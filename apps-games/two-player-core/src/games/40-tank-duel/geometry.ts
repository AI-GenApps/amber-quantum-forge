import type { Rock } from "./constants";

/** Smallest signed difference between two angles, in -pi..pi. */
export const angleDiff = (from: number, to: number): number => {
  let diff = (to - from) % (2 * Math.PI);
  if (diff > Math.PI) diff -= 2 * Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  return diff;
};

/** Turns `from` toward `to` by at most `step` radians. */
export const turnToward = (from: number, to: number, step: number): number => {
  const diff = angleDiff(from, to);
  return Math.abs(diff) <= step ? to : from + Math.sign(diff) * step;
};

/** Distance from a point to the segment a-b. */
export const distanceToSegment = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number => {
  const ex = bx - ax;
  const ey = by - ay;
  const length2 = ex * ex + ey * ey;
  const t =
    length2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / length2));
  return Math.hypot(px - (ax + ex * t), py - (ay + ey * t));
};

/** True when a rock sits on the straight line from a to b. */
export const blockedByRock = (
  rocks: readonly Rock[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  margin = 0,
): boolean =>
  rocks.some((rock) => distanceToSegment(rock.x, rock.y, ax, ay, bx, by) < rock.r + margin);
