import type { GestureSink, Point } from "@web-games/two-player-core";
import type { SwipeDir } from "@web-games/two-player-core/games/65-cab-dash";

/** Pixels of travel that make a swipe, as the rules say. */
export const SWIPE_MIN = 24;

/**
 * Which swipe a drag from `from` to `to` is, in the seat's own frame: the dominant axis wins, and a
 * swipe down (toward the player) is not a move. Null while the finger has not travelled far enough.
 */
export const classify = (from: Point, to: Point, minDistance = SWIPE_MIN): SwipeDir | null => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.hypot(dx, dy) < minDistance) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy < 0 ? "up" : null;
};

/**
 * One finger per seat: the swipe is recognised on the way, as soon as the finger has travelled far
 * enough, and a touch gives one swipe at most. A tap alone does nothing; a second finger is ignored.
 */
export const makeSwipeSink = (send: (dir: SwipeDir, at: Point) => void): GestureSink => {
  let id: number | null = null;
  let start: Point | null = null;
  let spent = false;
  const end = (pointer: number): void => {
    if (pointer !== id) return;
    id = null;
    start = null;
    spent = false;
  };
  return {
    down(pointer, point) {
      if (id !== null) return;
      id = pointer;
      start = point;
      spent = false;
    },
    move(pointer, point) {
      if (pointer !== id || spent || !start) return;
      const dir = classify(start, point);
      if (!dir) return;
      spent = true;
      send(dir, point);
    },
    up: (pointer) => end(pointer),
    cancel: end,
  };
};
