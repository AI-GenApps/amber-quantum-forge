import { describe, expect, it } from "vitest";
import { columnAt, keyAction, stepColumn } from "../src/board/input";

describe("keyboard mapping", () => {
  it("maps the keys 1 to 5 to a drop into that column", () => {
    for (let n = 1; n <= 5; n += 1) {
      expect(keyAction(String(n))).toEqual({ kind: "drop", column: n - 1 });
    }
  });

  it("ignores digits that are not columns and unknown keys", () => {
    for (const key of ["0", "6", "9", "a", "Tab", "F5"]) expect(keyAction(key)).toBeNull();
  });

  it("maps the arrows to focus moves", () => {
    expect(keyAction("ArrowLeft")).toEqual({ kind: "focus", delta: -1 });
    expect(keyAction("ArrowRight")).toEqual({ kind: "focus", delta: 1 });
  });

  it("maps U and Z to undo, Escape and P to the menu", () => {
    for (const key of ["u", "U", "z", "Z"]) expect(keyAction(key)).toEqual({ kind: "undo" });
    for (const key of ["Escape", "p", "P"]) expect(keyAction(key)).toEqual({ kind: "menu" });
  });

  it("never reacts with a modifier held (browser shortcuts stay intact)", () => {
    expect(keyAction("1", true)).toBeNull();
    expect(keyAction("z", true)).toBeNull();
  });
});

describe("pointer mapping", () => {
  it("maps a horizontal position to one of the five columns", () => {
    expect(columnAt(0, 0, 500)).toBe(0);
    expect(columnAt(99, 0, 500)).toBe(0);
    expect(columnAt(100, 0, 500)).toBe(1);
    expect(columnAt(250, 0, 500)).toBe(2);
    expect(columnAt(499, 0, 500)).toBe(4);
    expect(columnAt(500, 0, 500)).toBe(4);
  });

  it("honours the board offset and rejects points outside it", () => {
    expect(columnAt(120, 100, 200)).toBe(0);
    expect(columnAt(99, 100, 200)).toBeNull();
    expect(columnAt(301, 100, 200)).toBeNull();
    expect(columnAt(10, 0, 0)).toBeNull();
  });

  it("steps the focused column and clamps at the edges", () => {
    expect(stepColumn(null, 1)).toBe(0);
    expect(stepColumn(null, -1)).toBe(4);
    expect(stepColumn(2, 1)).toBe(3);
    expect(stepColumn(0, -1)).toBe(0);
    expect(stepColumn(4, 1)).toBe(4);
  });
});
