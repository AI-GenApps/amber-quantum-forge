import { describe, expect, it } from "vitest";
import { isTouchOnly } from "../screens/touchOnly";
import { controlRows } from "./text";

describe("controls list", () => {
  it("shows the keys on a desktop and leaves the key rows out on a touch-only device", () => {
    const desktop = controlRows(false).map(([keys]) => keys);
    expect(desktop).toContain("Left and right arrows, A and D");
    expect(desktop.some((keys) => /P$/.test(keys))).toBe(true);
    const touch = controlRows(true);
    const text = touch.flat().join(" ");
    expect(touch).toHaveLength(3);
    expect(text).not.toMatch(/arrow|Escape|Space|Enter|\bP\b|\bS, Q\b/);
    expect(text).toMatch(/Drag/);
  });

  it("reads (hover: none) and (pointer: coarse), and is false where matchMedia is missing or throws", () => {
    const seen: string[] = [];
    expect(
      isTouchOnly((query) => {
        seen.push(query);
        return { matches: true };
      }),
    ).toBe(true);
    expect(seen).toEqual(["(hover: none) and (pointer: coarse)"]);
    expect(isTouchOnly(() => ({ matches: false }))).toBe(false);
    expect(
      isTouchOnly(() => {
        throw new Error("no");
      }),
    ).toBe(false);
  });
});
