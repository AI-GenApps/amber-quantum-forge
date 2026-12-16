import type { PerSeat } from "../../match/seats";
import {
  CHEESE_MIN_FROM_MOUSE,
  CHEESE_MIN_FROM_WALL,
  CHEESE_TRIES,
  PICKUP_DISTANCE,
  YARD_H,
  YARD_W,
} from "./constants";
import { unit } from "./hash";
import type { Cheese, Mouse } from "./types";

const clearance = (spot: Cheese, mice: PerSeat<Mouse>): number =>
  Math.min(
    Math.hypot(spot.x - mice.p1.x, spot.y - mice.p1.y),
    Math.hypot(spot.x - mice.p2.x, spot.y - mice.p2.y),
  );

const candidate = (seed: number, index: number, attempt: number): Cheese => ({
  x: Math.round(
    CHEESE_MIN_FROM_WALL + unit(seed, index, attempt * 2) * (YARD_W - 2 * CHEESE_MIN_FROM_WALL),
  ),
  y: Math.round(
    CHEESE_MIN_FROM_WALL + unit(seed, index, attempt * 2 + 1) * (YARD_H - 2 * CHEESE_MIN_FROM_WALL),
  ),
});

/**
 * Cheese number `index`: the first seeded spot at least 120 units from both mice and 40 from a
 * wall. If none of the tries is far enough (mice in the middle of a small yard), the spot that was
 * farthest from both is taken. The yard is wide enough that the fallback is never nearer than the
 * rule on a normal run.
 */
export const placeCheese = (seed: number, index: number, mice: PerSeat<Mouse>): Cheese => {
  let best = candidate(seed, index, 0);
  let bestClearance = clearance(best, mice);
  if (bestClearance >= CHEESE_MIN_FROM_MOUSE) return best;
  for (let attempt = 1; attempt < CHEESE_TRIES; attempt += 1) {
    const spot = candidate(seed, index, attempt);
    const room = clearance(spot, mice);
    if (room >= CHEESE_MIN_FROM_MOUSE) return spot;
    if (room > bestClearance) {
      best = spot;
      bestClearance = room;
    }
  }
  return best;
};

export const touchesCheese = (mouse: Mouse, cheese: Cheese): boolean =>
  Math.hypot(mouse.x - cheese.x, mouse.y - cheese.y) <= PICKUP_DISTANCE;
