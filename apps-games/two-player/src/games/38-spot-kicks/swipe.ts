import type { Point } from "@web-games/two-player-core";
import type { Zone } from "@web-games/two-player-core/games/38-spot-kicks";

/** A swipe of at least this many points picks a zone. */
export const MIN_SWIPE = 48;
/** An upward swipe within this many degrees of straight up is the centre. */
export const CENTRE_CONE = 25;
/** Slowest swipe that still counts: a slow drag is not a flick. */
export const MAX_SWIPE_MS = 1500;

/**
 * The zone a swipe picks, in the seat's own frame (up is away from the player). Up and left is Left,
 * up is Centre, up and right is Right. Short swipes and downward swipes pick nothing.
 */
export const zoneOfSwipe = (from: Point, to: Point, durationMs: number): Zone | null => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.hypot(dx, dy) < MIN_SWIPE || durationMs > MAX_SWIPE_MS || dy > 0) return null;
  const fromVertical = (Math.atan2(Math.abs(dx), -dy) * 180) / Math.PI;
  if (fromVertical <= CENTRE_CONE) return "C";
  return dx < 0 ? "L" : "R";
};
