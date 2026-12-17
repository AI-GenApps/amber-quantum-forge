import type { Rng } from "@web-games/kit";
import {
  BOX_HALF_MAX,
  BOX_HALF_MIN,
  BUSH_R_MAX,
  BUSH_R_MIN,
  MIN_POCKET,
  ROLLED_OBSTACLES,
  START_CLEARANCE,
  YARD_H,
  YARD_W,
} from "./constants";
import { KEEP_CLEAR, obstacleGap, pointGap, turnObstacle, wallGap } from "./geometry";
import type { Obstacle } from "./types";

/** True when every obstacle is clear of the walls, the starts, the crown and each other. */
export const isFairLayout = (obstacles: readonly Obstacle[]): boolean =>
  obstacles.every(
    (o, i) =>
      wallGap(o) >= MIN_POCKET &&
      KEEP_CLEAR.every((p) => pointGap(p.x, p.y, o) >= START_CLEARANCE) &&
      obstacles.every((other, j) => j <= i || obstacleGap(o, other) >= MIN_POCKET),
  );

/** The yard of last resort: valid by construction (a test checks it). */
export const FALLBACK_LAYOUT: readonly Obstacle[] = (() => {
  const half: Obstacle[] = [
    { kind: "bush", x: 24, y: 36, size: 7 },
    { kind: "box", x: 76, y: 38, size: 6 },
    { kind: "bush", x: 32, y: 64, size: 6 },
    { kind: "box", x: 70, y: 68, size: 5 },
  ];
  return [...half, ...half.map(turnObstacle)];
})();

const rollOne = (rng: Rng): Obstacle => {
  const bush = rng.chance(0.5);
  const size = bush ? rng.float(BUSH_R_MIN, BUSH_R_MAX) : rng.float(BOX_HALF_MIN, BOX_HALF_MAX);
  return {
    kind: bush ? "bush" : "box",
    x: rng.float(MIN_POCKET + size, YARD_W - MIN_POCKET - size),
    y: rng.float(MIN_POCKET + size, YARD_H / 2),
    size,
  };
};

/** Rolls the half yard one obstacle at a time, checking it together with the turned copies. */
const rollHalf = (rng: Rng, triesEach: number): Obstacle[] | null => {
  const half: Obstacle[] = [];
  while (half.length < ROLLED_OBSTACLES) {
    let placed = false;
    for (let attempt = 0; attempt < triesEach && !placed; attempt += 1) {
      const next = [...half, rollOne(rng)];
      if (isFairLayout([...next, ...next.map(turnObstacle)])) {
        half.push(next[next.length - 1] as Obstacle);
        placed = true;
      }
    }
    if (!placed) return null;
  }
  return half;
};

/**
 * Eight obstacles that make the yard fair: four rolled for the top half and turned half a turn
 * for the bottom, none within 12 units of a start or the crown, no pocket narrower than 14 units.
 * After `restarts` failed rolls it takes the fixed fallback yard.
 */
export const buildYard = (rng: Rng, restarts = 30, triesEach = 60): readonly Obstacle[] => {
  for (let run = 0; run < restarts; run += 1) {
    const half = rollHalf(rng, triesEach);
    if (half !== null) return [...half, ...half.map(turnObstacle)];
  }
  return FALLBACK_LAYOUT;
};
