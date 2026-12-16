import type { Point } from "./geometry";

/** Two fingers per seat are tracked; a third is ignored until one lifts. */
export const MAX_POINTERS_PER_SEAT = 2;

export interface TrackedPointer {
  readonly id: number;
  readonly start: Point;
  readonly current: Point;
  /** Time of the down event in milliseconds (the event's own timestamp). */
  readonly downAt: number;
}

export interface PointerTracker {
  /** Starts tracking. False when the limit is reached or the id is already tracked. */
  down(id: number, point: Point, time: number): boolean;
  /** Updates a tracked pointer. False for an unknown id. */
  move(id: number, point: Point): boolean;
  /** Stops tracking and returns the pointer, or null for an unknown id. */
  up(id: number): TrackedPointer | null;
  has(id: number): boolean;
  get(id: number): TrackedPointer | null;
  /** Tracked pointers, oldest first. */
  list(): readonly TrackedPointer[];
  count(): number;
  clear(): void;
}

/** Tracks the pointers of one seat by pointerId, up to `limit` at once. */
export const createPointerTracker = (limit: number = MAX_POINTERS_PER_SEAT): PointerTracker => {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`createPointerTracker: limit must be a positive whole number, got ${limit}`);
  }
  const pointers = new Map<number, TrackedPointer>();
  return {
    down(id, point, time) {
      if (pointers.has(id) || pointers.size >= limit) return false;
      pointers.set(id, { id, start: point, current: point, downAt: time });
      return true;
    },
    move(id, point) {
      const known = pointers.get(id);
      if (!known) return false;
      pointers.set(id, { ...known, current: point });
      return true;
    },
    up(id) {
      const known = pointers.get(id);
      if (!known) return null;
      pointers.delete(id);
      return known;
    },
    has: (id) => pointers.has(id),
    get: (id) => pointers.get(id) ?? null,
    list: () => [...pointers.values()],
    count: () => pointers.size,
    clear: () => pointers.clear(),
  };
};
