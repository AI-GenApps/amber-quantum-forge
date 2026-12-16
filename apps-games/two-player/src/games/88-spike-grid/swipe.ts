import type { GestureSink, Point } from "@web-games/two-player-core";
import { dirOf, SWIPE_MIN, type SwipeDir } from "./floor";

/**
 * Recognises a swipe on the way, not after the lift: once a finger has moved 20 px from where it
 * started (or from its last swipe) the dominant axis picks left, right, up or down, and the finger
 * starts over from there, so one long drag can hop twice. A tap alone does nothing. Points arrive in
 * the seat's own frame, so "up" is always away from the player.
 */
export const makeSwipeSink = (onSwipe: (dir: SwipeDir) => void): GestureSink => {
  const anchors = new Map<number, Point>();
  return {
    down: (id, point) => void anchors.set(id, point),
    move(id, point) {
      const anchor = anchors.get(id);
      if (!anchor) return;
      const dx = point.x - anchor.x;
      const dy = point.y - anchor.y;
      if (Math.hypot(dx, dy) < SWIPE_MIN) return;
      anchors.set(id, point);
      onSwipe(dirOf(dx, dy));
    },
    up: (id) => void anchors.delete(id),
    cancel: (id) => void anchors.delete(id),
  };
};
