import { directionForKey, swipeDirection } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { createGesture, MIN_SWIPE_PX } from "../src/board/gesture";
import { keyAction } from "../src/game/useGameKeys";

/** Screen angle in degrees (0 = right, 90 = down) to a swipe of length 100. */
const swipeAt = (degrees: number) => {
  const rad = (degrees * Math.PI) / 180;
  return swipeDirection(Math.cos(rad) * 100, Math.sin(rad) * 100, 10);
};

describe("swipe sectors (60 degrees each, centred on the six directions)", () => {
  const centres: ReadonlyArray<readonly [number, number, string]> = [
    [-30, 0, "NE"],
    [30, 1, "SE"],
    [90, 2, "S"],
    [150, 3, "SW"],
    [210, 4, "NW"],
    [270, 5, "N"],
  ];
  for (const [angle, direction, name] of centres) {
    it(`${name} covers ${angle} degrees and 25 degrees either side`, () => {
      expect(swipeAt(angle)).toBe(direction);
      expect(swipeAt(angle - 25)).toBe(direction);
      expect(swipeAt(angle + 25)).toBe(direction);
    });
  }

  it("moves to the next sector across the borders", () => {
    expect(swipeAt(-1)).toBe(0);
    expect(swipeAt(1)).toBe(1);
    expect(swipeAt(59)).toBe(1);
    expect(swipeAt(61)).toBe(2);
    expect(swipeAt(-61)).toBe(5);
  });

  it("sends a pure horizontal swipe to SE (right) or NW (left)", () => {
    expect(swipeDirection(80, 0, 10)).toBe(1);
    expect(swipeDirection(-80, 0, 10)).toBe(4);
  });

  it("ignores swipes below the minimum distance and bad numbers", () => {
    expect(swipeDirection(3, 3, 24)).toBeNull();
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(Number.NaN, 5)).toBeNull();
  });
});

describe("pointer gesture", () => {
  it("returns the direction of a long enough drag from the same pointer", () => {
    const gesture = createGesture();
    gesture.begin(1, 100, 100);
    expect(gesture.end(1, 100, 100 + MIN_SWIPE_PX + 20)).toBe(2);
  });

  it("returns null for a tap, a short drag, a different pointer, and a second release", () => {
    const gesture = createGesture();
    gesture.begin(1, 100, 100);
    expect(gesture.end(1, 104, 104)).toBeNull();
    gesture.begin(1, 100, 100);
    expect(gesture.end(2, 200, 100)).toBeNull();
    expect(gesture.end(1, 200, 100)).toBe(1);
    expect(gesture.end(1, 300, 100)).toBeNull();
  });

  it("forgets a cancelled gesture", () => {
    const gesture = createGesture();
    gesture.begin(1, 0, 0);
    gesture.cancel();
    expect(gesture.end(1, 100, 0)).toBeNull();
  });
});

describe("keyboard", () => {
  const key = (
    value: string,
    mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey", boolean>> = {},
  ) => keyAction({ key: value, ctrlKey: false, metaKey: false, altKey: false, ...mods });

  it("maps Q W E A S D to NW N NE SW S SE in either case", () => {
    const expected: Record<string, number> = { q: 4, w: 5, e: 0, a: 3, s: 2, d: 1 };
    for (const [letter, direction] of Object.entries(expected)) {
      expect(key(letter)).toEqual({ kind: "move", direction });
      expect(key(letter.toUpperCase())).toEqual({ kind: "move", direction });
      expect(directionForKey(letter)).toBe(direction);
    }
  });

  it("maps Z and U to undo and ignores other keys and shortcuts", () => {
    expect(key("z")).toEqual({ kind: "undo" });
    expect(key("U")).toEqual({ kind: "undo" });
    expect(key("x")).toBeNull();
    expect(key("ArrowUp")).toBeNull();
    expect(key("w", { ctrlKey: true })).toBeNull();
    expect(key("z", { metaKey: true })).toBeNull();
  });
});
