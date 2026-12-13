import { DOWN, LEFT, RIGHT, UP } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import { isUndoKey, keyDirection, SWIPE_THRESHOLD, swipeDirection } from "../src/board/input";

describe("swipe mapping", () => {
  it("maps the longer axis to a direction", () => {
    expect(swipeDirection(60, 5)).toBe(RIGHT);
    expect(swipeDirection(-60, 5)).toBe(LEFT);
    expect(swipeDirection(5, 60)).toBe(DOWN);
    expect(swipeDirection(5, -60)).toBe(UP);
    expect(swipeDirection(-40, -70)).toBe(UP);
    expect(swipeDirection(70, 40)).toBe(RIGHT);
  });

  it("ignores movement below the threshold and accepts it at the threshold", () => {
    expect(swipeDirection(SWIPE_THRESHOLD - 1, 0)).toBeNull();
    expect(swipeDirection(0, -(SWIPE_THRESHOLD - 1))).toBeNull();
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(SWIPE_THRESHOLD, 0)).toBe(RIGHT);
    expect(swipeDirection(3, 10, 8)).toBe(DOWN);
  });

  it("counts an exact diagonal as vertical", () => {
    expect(swipeDirection(40, 40)).toBe(DOWN);
    expect(swipeDirection(-40, -40)).toBe(UP);
  });
});

describe("keyboard mapping", () => {
  it("maps arrow keys and W A S D", () => {
    expect(keyDirection("ArrowUp")).toBe(UP);
    expect(keyDirection("ArrowRight")).toBe(RIGHT);
    expect(keyDirection("ArrowDown")).toBe(DOWN);
    expect(keyDirection("ArrowLeft")).toBe(LEFT);
    expect(keyDirection("w")).toBe(UP);
    expect(keyDirection("d")).toBe(RIGHT);
    expect(keyDirection("s")).toBe(DOWN);
    expect(keyDirection("a")).toBe(LEFT);
    expect(keyDirection("W")).toBe(UP);
    expect(keyDirection("A")).toBe(LEFT);
  });

  it("ignores every other key", () => {
    for (const key of ["q", "e", "Enter", " ", "Escape", "constructor", "1", "Shift"]) {
      expect(keyDirection(key)).toBeNull();
    }
  });

  it("knows the undo keys", () => {
    expect(isUndoKey("z")).toBe(true);
    expect(isUndoKey("u")).toBe(true);
    expect(isUndoKey("a")).toBe(false);
  });
});
