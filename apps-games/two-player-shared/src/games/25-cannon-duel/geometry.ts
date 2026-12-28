import {
  ANGLE_MAX,
  ANGLE_MIN,
  ARENA_WIDTH,
  POWER_MAX,
  POWER_MIN,
  type Ridge,
  surfaceY,
} from "@web-games/two-player-core/games/25-cannon-duel";

export const ARENA_VIEW = { width: ARENA_WIDTH, height: 70 } as const;

/** 0 to 1 along the angle bar for a locked angle in radians. */
export const angleToMarker = (angle: number): number =>
  Math.min(1, Math.max(0, (angle - ANGLE_MIN) / (ANGLE_MAX - ANGLE_MIN)));

/** 0 to 1 along the power bar for a locked power (0.2 to 1). */
export const powerToMarker = (power: number): number =>
  Math.min(1, Math.max(0, (power - POWER_MIN) / (POWER_MAX - POWER_MIN)));

export const radToDeg = (angle: number): number => (angle * 180) / Math.PI;

const SAMPLE_STEP = 2;
/** The scenery runs past the view box on every side, so letterboxing never shows bare sky. */
const BLEED = 60;
const FLOOR = 140;

/** The ground line with the ridge as a closed filled path (units of the arena view box). */
export const groundPath = (ridge: Ridge): string => {
  const points: string[] = [];
  for (let x = -BLEED; x <= ARENA_WIDTH + BLEED; x += SAMPLE_STEP) {
    points.push(`L${x},${surfaceY(ridge, x).toFixed(2)}`);
  }
  return `M${-BLEED},${FLOOR} ${points.join(" ")} L${ARENA_WIDTH + BLEED},${FLOOR} Z`;
};

/** Only the top edge of the ground, to stroke a highlight along it. */
export const groundEdge = (ridge: Ridge): string => {
  const points: string[] = [];
  for (let x = -BLEED; x <= ARENA_WIDTH + BLEED; x += SAMPLE_STEP) {
    points.push(`${x === -BLEED ? "M" : "L"}${x},${surfaceY(ridge, x).toFixed(2)}`);
  }
  return points.join(" ");
};

/** Soft background hills that never change: a fixed wavy band. */
export const FAR_HILLS = (() => {
  const points: string[] = [];
  for (let x = -BLEED; x <= ARENA_WIDTH + BLEED; x += SAMPLE_STEP) {
    const y = 46 + 5 * Math.sin(x / 11) + 3 * Math.sin(x / 5 + 1);
    points.push(`L${x},${y.toFixed(2)}`);
  }
  return `M${-BLEED},${FLOOR} ${points.join(" ")} L${ARENA_WIDTH + BLEED},${FLOOR} Z`;
})();

/** A fixed scatter of stars: x, y, radius. */
export const STARS: readonly (readonly [number, number, number])[] = [
  [6, 6, 0.5],
  [15, 14, 0.35],
  [24, 5, 0.4],
  [33, 18, 0.3],
  [41, 8, 0.5],
  [52, 3, 0.35],
  [60, 15, 0.4],
  [69, 7, 0.3],
  [77, 19, 0.45],
  [84, 4, 0.35],
  [92, 12, 0.5],
  [97, 22, 0.3],
  [47, 24, 0.3],
  [10, 26, 0.35],
];
