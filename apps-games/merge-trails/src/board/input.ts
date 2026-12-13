import type { Move } from "@web-games/merge-trails-core";

export const UP = 0;
export const RIGHT = 1;
export const DOWN = 2;
export const LEFT = 3;

/** The swipe must travel this far (in px) before it counts, scaled up on a big board. */
export const swipeThreshold = (boardPx: number): number => Math.max(24, Math.round(boardPx * 0.08));

/** The direction of a drag, or null when it is too short. The longer axis wins. */
export const swipeDirection = (dx: number, dy: number, threshold: number): Move | null => {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? RIGHT : LEFT;
  return dy > 0 ? DOWN : UP;
};

const KEYS: Readonly<Record<string, Move>> = {
  ArrowUp: UP,
  ArrowRight: RIGHT,
  ArrowDown: DOWN,
  ArrowLeft: LEFT,
  w: UP,
  d: RIGHT,
  s: DOWN,
  a: LEFT,
};

/** The direction of a key (arrows or WASD), or null for any other key. */
export const keyDirection = (key: string): Move | null => {
  const direction = KEYS[key.length === 1 ? key.toLowerCase() : key];
  return direction === undefined ? null : direction;
};

export const DIRECTION_NAMES = ["up", "right", "down", "left"] as const;

export type KeyCommand = "undo" | "restart" | null;

/** Z or Ctrl+Z undoes; R restarts. Everything else is not a command. */
export const keyCommand = (key: string, ctrl: boolean): KeyCommand => {
  const lower = key.toLowerCase();
  if (lower === "z") return "undo";
  if (lower === "r" && !ctrl) return "restart";
  return null;
};
