import { describe, expect, it } from "vitest";
import {
  CASTLE,
  ENTRY,
  isOnRing,
  LANE_END,
  LANE_START,
  PAWNS,
  progressAt,
  RING,
  squareOf,
} from "./index";

describe("1 card chase: board", () => {
  it("has a 40-square ring, 3 pawns, entries on squares 0 and 20 and a castle at 45", () => {
    expect(RING).toBe(40);
    expect(PAWNS).toBe(3);
    expect(ENTRY).toEqual({ p1: 0, p2: 20 });
    expect(LANE_START).toBe(41);
    expect(LANE_END).toBe(44);
    expect(CASTLE).toBe(45);
  });

  it("counts progress 1 to 40 round the ring from each seat's own entry", () => {
    expect(squareOf("p1", 1)).toBe(0);
    expect(squareOf("p1", 40)).toBe(39);
    expect(squareOf("p2", 1)).toBe(20);
    expect(squareOf("p2", 21)).toBe(0);
    expect(squareOf("p2", 40)).toBe(19);
  });

  it("maps a square back to progress for either seat", () => {
    for (const seat of ["p1", "p2"] as const) {
      for (let progress = 1; progress <= 40; progress += 1) {
        expect(progressAt(seat, squareOf(seat, progress))).toBe(progress);
      }
    }
    expect(progressAt("p1", 20)).toBe(21);
    expect(progressAt("p2", 0)).toBe(21);
    expect(progressAt("p2", 19)).toBe(40);
  });

  it("calls only progress 1 to 40 'on the ring'", () => {
    expect([0, 1, 40, 41, 45].map(isOnRing)).toEqual([false, true, true, false, false]);
  });
});
