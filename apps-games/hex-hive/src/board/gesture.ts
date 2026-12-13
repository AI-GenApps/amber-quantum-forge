import { type Direction, swipeDirection } from "@web-games/hex-hive-core";

/** Shortest swipe, in CSS pixels, that counts: a fifth of a hexagon on a 360px phone. */
export const MIN_SWIPE_PX = 24;

export interface Gesture {
  begin(pointerId: number, x: number, y: number): void;
  /** The direction when the pointer lifts, or null for a tap, a short drag or another pointer. */
  end(pointerId: number, x: number, y: number): Direction | null;
  cancel(): void;
}

/** Tracks one pointer from press to release; the direction comes from the core's six sectors. */
export const createGesture = (minDistance: () => number = () => MIN_SWIPE_PX): Gesture => {
  let start: { id: number; x: number; y: number } | null = null;
  return {
    begin(pointerId, x, y) {
      start = { id: pointerId, x, y };
    },
    end(pointerId, x, y) {
      const origin = start;
      if (!origin || origin.id !== pointerId) return null;
      start = null;
      return swipeDirection(x - origin.x, y - origin.y, minDistance());
    },
    cancel() {
      start = null;
    },
  };
};
