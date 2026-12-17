import { describe, expect, it } from "vitest";
import {
  contains,
  fromSeatPoint,
  mirrorVector,
  screenToSeat,
  seatAt,
  seatToScreen,
  splitZones,
  toSeatVector,
} from "./geometry";
import { createPointerTracker } from "./pointers";

describe("split zones", () => {
  const zones = splitZones({ width: 390, height: 844 }, 57);

  it("gives both seats the same height and covers the whole screen", () => {
    expect(zones.p1.height).toBe(zones.p2.height);
    expect(zones.p2.y).toBe(0);
    expect(zones.p2.y + zones.p2.height).toBe(zones.strip.y);
    expect(zones.strip.y + zones.strip.height).toBe(zones.p1.y);
    expect(zones.p1.y + zones.p1.height).toBe(844);
    expect(zones.strip.height).toBe(58);
  });

  it("rejects a strip that does not fit", () => {
    expect(() => splitZones({ width: 10, height: 100 }, 100)).toThrow("does not fit");
    expect(() => splitZones({ width: 10, height: 100 }, -1)).toThrow("does not fit");
  });

  it("finds the seat under a point; the strip belongs to nobody", () => {
    expect(seatAt(zones, { x: 10, y: 10 })).toBe("p2");
    expect(seatAt(zones, { x: 10, y: 430 })).toBeNull();
    expect(seatAt(zones, { x: 10, y: 800 })).toBe("p1");
    expect(seatAt(zones, { x: 400, y: 800 })).toBeNull();
    expect(contains(zones.p1, { x: 0, y: 844 })).toBe(false);
  });
});

describe("mirror mapping for the rotated seat", () => {
  const zones = splitZones({ width: 400, height: 900 }, 100);

  it("leaves seat 1 upright", () => {
    const p = { x: 30, y: zones.p1.y + 40 };
    expect(screenToSeat("p1", zones, p)).toEqual({ x: 30, y: 40 });
  });

  it("turns seat 2's touches half a turn: its top-left is the seat's bottom-right", () => {
    expect(screenToSeat("p2", zones, { x: 0, y: 0 })).toEqual({ x: 400, y: 400 });
    expect(screenToSeat("p2", zones, { x: 400, y: 400 })).toEqual({ x: 0, y: 0 });
    // a finger near the top edge of the screen is near seat 2's own bottom
    expect(screenToSeat("p2", zones, { x: 100, y: 10 }).y).toBe(390);
  });

  it("maps screen to seat and back to the same point for both seats", () => {
    for (const seat of ["p1", "p2"] as const) {
      const point = { x: 123, y: zones[seat].y + 77 };
      expect(seatToScreen(seat, zones, screenToSeat(seat, zones, point))).toEqual(point);
    }
    expect(fromSeatPoint("p2", fromSeatPoint("p2", { x: 5, y: 6 }, zones.p2), zones.p2)).toEqual({
      x: 5,
      y: 6,
    });
  });

  it("flips directions for seat 2 only", () => {
    expect(mirrorVector({ x: 3, y: -4 })).toEqual({ x: -3, y: 4 });
    expect(toSeatVector("p1", { x: 3, y: -4 })).toEqual({ x: 3, y: -4 });
    expect(toSeatVector("p2", { x: 3, y: -4 })).toEqual({ x: -3, y: 4 });
  });
});

describe("pointer tracker", () => {
  const at = (x: number) => ({ x, y: 0 });

  it("tracks pointers by id and limits a seat to two", () => {
    const tracker = createPointerTracker();
    expect(tracker.down(7, at(1), 100)).toBe(true);
    expect(tracker.down(8, at(2), 110)).toBe(true);
    expect(tracker.down(9, at(3), 120)).toBe(false);
    expect(tracker.down(7, at(4), 130)).toBe(false);
    expect(tracker.count()).toBe(2);
    expect(tracker.list().map((p) => p.id)).toEqual([7, 8]);
  });

  it("moves, ends and frees a slot", () => {
    const tracker = createPointerTracker(2);
    tracker.down(1, at(1), 0);
    expect(tracker.move(1, at(9))).toBe(true);
    expect(tracker.get(1)?.current).toEqual(at(9));
    expect(tracker.get(1)?.start).toEqual(at(1));
    expect(tracker.move(5, at(9))).toBe(false);
    expect(tracker.up(5)).toBeNull();
    expect(tracker.up(1)?.current).toEqual(at(9));
    expect(tracker.has(1)).toBe(false);
    tracker.down(2, at(2), 0);
    tracker.down(3, at(3), 0);
    tracker.clear();
    expect(tracker.count()).toBe(0);
  });

  it("rejects a bad limit", () => {
    expect(() => createPointerTracker(0)).toThrow("positive whole number");
  });
});
