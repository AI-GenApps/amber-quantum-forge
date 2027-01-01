import type { Point, Track } from "./track";
import { rightOf } from "./track";

export interface WallContact {
  /** Unit normal pointing out of the road. */
  nx: number;
  nz: number;
  /** Metres the point is already past the wall, 0 or more. */
  depth: number;
  /** Metres it would be past after moving on by one step. Negative means still clear. */
  next: number;
}

/**
 * The walls are the circuit's two edges, solved in plan view instead of with colliders: a row of
 * boxes catches a fast car on its joints, and a thin mesh lets it through.
 */
export function wallContact(
  track: Track,
  point: Point,
  velocity: Point,
  dt: number,
  hint: number,
): WallContact {
  const here = track.locate(point.x, point.z, hint);
  const side = here.offset * 2 > here.right - here.left ? 1 : -1;
  const a = track.wallPoint(here.index, side);
  const b = track.wallPoint(here.index + 1, side);
  const length = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) || 1;
  const r = rightOf((b.x - a.x) / length, (b.z - a.z) / length);
  const nx = r.x * side;
  const nz = r.z * side;
  const past = (point.x - a.x) * nx + (point.z - a.z) * nz;
  return {
    nx,
    nz,
    depth: Math.max(0, past),
    next: past + (velocity.x * nx + velocity.z * nz) * dt,
  };
}
