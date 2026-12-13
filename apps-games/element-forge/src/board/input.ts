import { DOWN, LEFT, RIGHT, UP } from "@web-games/element-forge-core";

/** Pixels a pointer must travel before it counts as a swipe. */
export const SWIPE_THRESHOLD = 24;

/**
 * The direction of a swipe, or null when the pointer moved less than `threshold`.
 * The longer axis wins; an exact tie counts as vertical.
 */
export const swipeDirection = (
  dx: number,
  dy: number,
  threshold: number = SWIPE_THRESHOLD,
): number | null => {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < threshold) return null;
  if (ax > ay) return dx > 0 ? RIGHT : LEFT;
  return dy > 0 ? DOWN : UP;
};

const KEYS: ReadonlyMap<string, number> = new Map([
  ["ArrowUp", UP],
  ["ArrowRight", RIGHT],
  ["ArrowDown", DOWN],
  ["ArrowLeft", LEFT],
  ["w", UP],
  ["d", RIGHT],
  ["s", DOWN],
  ["a", LEFT],
]);

/** The direction a key stands for (arrow keys, or W A S D in either case), or null. */
export const keyDirection = (key: string): number | null =>
  KEYS.get(key) ?? KEYS.get(key.toLowerCase()) ?? null;

export const isUndoKey = (key: string): boolean => key === "z" || key === "Z" || key === "u";
