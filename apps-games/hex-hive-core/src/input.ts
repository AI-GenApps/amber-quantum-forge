import type { Direction } from "./board";

/**
 * Maps a swipe to a direction. The plane is cut into six 60-degree sectors centred on the six
 * directions (NE at -30 degrees on screen, then clockwise), so the sector borders are the
 * horizontal axis and the lines 60 degrees either side of it. A swipe exactly on a border belongs
 * to the sector clockwise of it (a pure rightward swipe is SE). `dx`, `dy` are screen deltas (y
 * grows downward). Returns null for a swipe shorter than `minDistance` or any non-finite input.
 */
export const swipeDirection = (dx: number, dy: number, minDistance = 0): Direction | null => {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const length = Math.hypot(dx, dy);
  if (length === 0 || length < minDistance) return null;
  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
  const clockwise = (degrees + 360) % 360;
  return ((Math.floor(clockwise / 60 + 1e-9) + 1) % 6) as Direction;
};

/** Keyboard: E NE, D SE, S S, A SW, Q NW, W N (the left hand sits on the honeycomb). */
export const KEY_DIRECTIONS: Readonly<Record<string, Direction>> = {
  e: 0,
  d: 1,
  s: 2,
  a: 3,
  q: 4,
  w: 5,
};

/** The direction of a `KeyboardEvent.key`, case-insensitive; null for any other key. */
export const directionForKey = (key: string): Direction | null =>
  typeof key === "string" && Object.hasOwn(KEY_DIRECTIONS, key.toLowerCase())
    ? (KEY_DIRECTIONS[key.toLowerCase()] ?? null)
    : null;
