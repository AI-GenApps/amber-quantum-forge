import { describe, expect, it } from "vitest";
import {
  createSwipeTracker,
  keyCommand,
  keyMove,
  SWIPE_MIN_PX,
  swipeMove,
  swipeThreshold,
} from "../src/board/input";

describe("swipeMove", () => {
  it("maps each direction (0 up, 1 right, 2 down, 3 left)", () => {
    expect(swipeMove(0, -60)).toBe(0);
    expect(swipeMove(60, 0)).toBe(1);
    expect(swipeMove(0, 60)).toBe(2);
    expect(swipeMove(-60, 0)).toBe(3);
  });

  it("takes the longer axis of a diagonal drag", () => {
    expect(swipeMove(50, -30)).toBe(1);
    expect(swipeMove(-20, 55)).toBe(2);
    expect(swipeMove(-45, -46)).toBe(0);
  });

  it("ignores short drags and exact diagonals", () => {
    expect(swipeMove(SWIPE_MIN_PX - 1, 0)).toBeNull();
    expect(swipeMove(0, 0)).toBeNull();
    expect(swipeMove(40, 40)).toBeNull();
    expect(swipeMove(SWIPE_MIN_PX, 0)).toBe(1);
  });

  it("scales the threshold down on tiny boards but never below 16px", () => {
    expect(swipeThreshold(600)).toBe(SWIPE_MIN_PX);
    expect(swipeThreshold(200)).toBe(20);
    expect(swipeThreshold(40)).toBe(16);
  });
});

describe("keyboard", () => {
  it("maps arrows and W A S D in either case", () => {
    expect(keyMove("ArrowUp")).toBe(0);
    expect(keyMove("ArrowRight")).toBe(1);
    expect(keyMove("ArrowDown")).toBe(2);
    expect(keyMove("ArrowLeft")).toBe(3);
    expect(keyMove("w")).toBe(0);
    expect(keyMove("D")).toBe(1);
    expect(keyMove("s")).toBe(2);
    expect(keyMove("A")).toBe(3);
    expect(keyMove("x")).toBeNull();
    expect(keyMove("Enter")).toBeNull();
  });

  it("maps commands: undo with Ctrl or Cmd Z (or U), menu with Escape or P", () => {
    expect(keyCommand({ key: "z", ctrlKey: true })).toEqual({ kind: "undo" });
    expect(keyCommand({ key: "Z", metaKey: true })).toEqual({ kind: "undo" });
    expect(keyCommand({ key: "u" })).toEqual({ kind: "undo" });
    expect(keyCommand({ key: "Escape" })).toEqual({ kind: "menu" });
    expect(keyCommand({ key: "p" })).toEqual({ kind: "menu" });
    expect(keyCommand({ key: "ArrowLeft" })).toEqual({ kind: "move", move: 3 });
  });

  it("leaves browser shortcuts alone", () => {
    expect(keyCommand({ key: "ArrowLeft", altKey: true })).toBeNull();
    expect(keyCommand({ key: "w", ctrlKey: true })).toBeNull();
    expect(keyCommand({ key: "r", metaKey: true })).toBeNull();
  });
});

describe("swipe tracker", () => {
  it("reports one swipe per touch, as soon as it is long enough", () => {
    const tracker = createSwipeTracker();
    tracker.down(1, 100, 100, 400);
    expect(tracker.move(1, 110, 100)).toBeNull();
    expect(tracker.move(1, 140, 102)).toBe(1);
    expect(tracker.move(1, 200, 100)).toBeNull();
    expect(tracker.up(1, 260, 100)).toBeNull();
  });

  it("reports on release when no move crossed the threshold", () => {
    const tracker = createSwipeTracker();
    tracker.down(7, 100, 100, 400);
    expect(tracker.up(7, 98, 40)).toBe(0);
  });

  it("ignores other pointers and cancelled touches", () => {
    const tracker = createSwipeTracker();
    tracker.down(1, 0, 0, 400);
    expect(tracker.move(2, 100, 0)).toBeNull();
    tracker.cancel();
    expect(tracker.up(1, 100, 0)).toBeNull();
  });

  it("starts fresh on the next touch", () => {
    const tracker = createSwipeTracker();
    tracker.down(1, 0, 0, 400);
    expect(tracker.up(1, -80, 0)).toBe(3);
    tracker.down(2, 0, 0, 400);
    expect(tracker.up(2, 0, 80)).toBe(2);
  });
});
