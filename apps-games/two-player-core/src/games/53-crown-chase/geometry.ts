import { CROWN_AT, START, YARD_H, YARD_W } from "./constants";
import type { Obstacle, Vec } from "./types";

/** The same point after half a turn of the yard. */
export const turn = (point: Vec): Vec => ({ x: YARD_W - point.x, y: YARD_H - point.y });

export const turnObstacle = (obstacle: Obstacle): Obstacle => ({ ...obstacle, ...turn(obstacle) });

/** Distance from a point to the surface of an obstacle (negative inside). */
export const pointGap = (px: number, py: number, o: Obstacle): number => {
  if (o.kind === "bush") return Math.hypot(px - o.x, py - o.y) - o.size;
  const dx = Math.max(0, Math.abs(px - o.x) - o.size);
  const dy = Math.max(0, Math.abs(py - o.y) - o.size);
  return Math.hypot(dx, dy);
};

/** Distance between the surfaces of two obstacles. */
export const obstacleGap = (a: Obstacle, b: Obstacle): number => {
  if (a.kind === "bush" && b.kind === "bush") {
    return Math.hypot(a.x - b.x, a.y - b.y) - a.size - b.size;
  }
  if (a.kind === "bush") return pointGap(a.x, a.y, b) - a.size;
  if (b.kind === "bush") return pointGap(b.x, b.y, a) - b.size;
  const dx = Math.max(0, Math.abs(a.x - b.x) - a.size - b.size);
  const dy = Math.max(0, Math.abs(a.y - b.y) - a.size - b.size);
  return Math.hypot(dx, dy);
};

/** Distance from an obstacle's surface to the nearest yard wall. */
export const wallGap = (o: Obstacle): number =>
  Math.min(o.x - o.size, YARD_W - o.x - o.size, o.y - o.size, YARD_H - o.y - o.size);

/** The points that must stay clear: both starts and the crown. */
export const KEEP_CLEAR: readonly Vec[] = [START.p1, START.p2, CROWN_AT];
