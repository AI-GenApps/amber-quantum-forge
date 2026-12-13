import { describe, expect, it } from "vitest";
import { type Direction, directionForKey, KEY_DIRECTIONS, swipeDirection } from "../src/index";

const polar = (degrees: number, length = 50): [number, number] => {
  const radians = (degrees * Math.PI) / 180;
  return [Math.cos(radians) * length, Math.sin(radians) * length];
};

describe("swipe angle to direction", () => {
  // Screen angles run clockwise from the right (y grows downward).
  it.each([
    [-30, 0],
    [30, 1],
    [90, 2],
    [150, 3],
    [210, 4],
    [270, 5],
  ] as const)("a swipe at %i degrees is direction %i", (degrees, expected) => {
    expect(swipeDirection(...polar(degrees))).toBe(expected);
  });

  it("buckets every angle into the sector around its direction", () => {
    for (let degrees = 0; degrees < 360; degrees += 1) {
      const centre = [...Array(6).keys()].find((k) => {
        const delta = Math.abs(((((degrees - (-30 + 60 * k)) % 360) + 540) % 360) - 180);
        return delta < 30 - 1e-6;
      });
      if (centre === undefined) continue; // on a border, covered below
      expect(swipeDirection(...polar(degrees))).toBe(centre as Direction);
    }
  });

  it("puts a swipe exactly on a sector border into the sector clockwise of it", () => {
    expect(swipeDirection(10, 0)).toBe(1); // pure right: border of NE and SE
    expect(swipeDirection(-10, 0)).toBe(4); // pure left: border of SW and NW
    expect(swipeDirection(...polar(60))).toBe(2);
    expect(swipeDirection(...polar(120))).toBe(3);
    expect(swipeDirection(...polar(180))).toBe(4);
    expect(swipeDirection(...polar(240))).toBe(5);
    expect(swipeDirection(...polar(300))).toBe(0);
  });

  it("maps straight swipes up and down to N and S", () => {
    expect(swipeDirection(0, -40)).toBe(5);
    expect(swipeDirection(0, 40)).toBe(2);
  });

  it("is independent of the swipe length", () => {
    for (const length of [1, 7, 300, 1e6]) expect(swipeDirection(...polar(100, length))).toBe(2);
  });

  it("ignores short or meaningless swipes", () => {
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(3, 4, 10)).toBeNull();
    expect(swipeDirection(30, 40, 10)).not.toBeNull();
    expect(swipeDirection(Number.NaN, 5)).toBeNull();
    expect(swipeDirection(5, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("keyboard", () => {
  it("maps Q W E A S D to the six directions, either case", () => {
    expect(directionForKey("e")).toBe(0);
    expect(directionForKey("D")).toBe(1);
    expect(directionForKey("s")).toBe(2);
    expect(directionForKey("a")).toBe(3);
    expect(directionForKey("Q")).toBe(4);
    expect(directionForKey("w")).toBe(5);
    expect(new Set(Object.values(KEY_DIRECTIONS)).size).toBe(6);
  });

  it("ignores every other key, including object property names", () => {
    for (const key of ["x", "", "Enter", "ArrowUp", "constructor", "__proto__", "toString"]) {
      expect(directionForKey(key)).toBeNull();
    }
    expect(directionForKey(undefined as unknown as string)).toBeNull();
  });
});
