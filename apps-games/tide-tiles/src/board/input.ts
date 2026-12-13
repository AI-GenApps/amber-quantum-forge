import type { Move } from "@web-games/tide-tiles-core";

/** Fewest pixels a finger or mouse must travel for a swipe; scaled down on tiny boards. */
export const SWIPE_MIN_PX = 28;

export const swipeThreshold = (boardWidth: number): number =>
  Math.max(16, Math.min(SWIPE_MIN_PX, boardWidth * 0.1));

/** The swipe direction of a drag: the longer axis wins, a diagonal tie or a short drag is no swipe. */
export const swipeMove = (dx: number, dy: number, threshold = SWIPE_MIN_PX): Move | null => {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < threshold || ax === ay) return null;
  if (ax > ay) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
};

const KEY_MOVES: Readonly<Record<string, Move>> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
  w: 0,
  d: 1,
  s: 2,
  a: 3,
};

/** Arrow keys and W A S D (either case). */
export const keyMove = (key: string): Move | null =>
  KEY_MOVES[key.length === 1 ? key.toLowerCase() : key] ?? null;

export type KeyCommand =
  | { readonly kind: "move"; readonly move: Move }
  | { readonly kind: "undo" }
  | { readonly kind: "menu" };

export interface KeyLike {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}

/** What a key press does on the game screen, if anything. Z with Ctrl or Cmd (or U) undoes. */
export const keyCommand = (event: KeyLike): KeyCommand | null => {
  if (event.altKey) return null;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if ((event.ctrlKey || event.metaKey) && key === "z") return { kind: "undo" };
  if (event.ctrlKey || event.metaKey) return null;
  if (key === "u") return { kind: "undo" };
  if (key === "Escape" || key === "p") return { kind: "menu" };
  const move = keyMove(key);
  return move === null ? null : { kind: "move", move };
};

export interface SwipeTracker {
  down(id: number, x: number, y: number, boardWidth: number): void;
  /** Reports a swipe as soon as the drag is long enough, once per touch. */
  move(id: number, x: number, y: number): Move | null;
  up(id: number, x: number, y: number): Move | null;
  cancel(): void;
}

export const createSwipeTracker = (): SwipeTracker => {
  let active: { id: number; x: number; y: number; threshold: number; used: boolean } | null = null;
  const probe = (id: number, x: number, y: number): Move | null => {
    if (active === null || active.id !== id || active.used) return null;
    const move = swipeMove(x - active.x, y - active.y, active.threshold);
    if (move !== null) active.used = true;
    return move;
  };
  return {
    down(id, x, y, boardWidth) {
      active = { id, x, y, threshold: swipeThreshold(boardWidth), used: false };
    },
    move: probe,
    up(id, x, y) {
      const move = probe(id, x, y);
      if (active?.id === id) active = null;
      return move;
    },
    cancel() {
      active = null;
    },
  };
};
