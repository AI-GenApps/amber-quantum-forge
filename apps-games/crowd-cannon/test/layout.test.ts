import { ARENA_HEIGHT, ARENA_WIDTH } from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import { fitArena } from "../src/arena/layout";

describe("fitArena", () => {
  it("letterboxes a wide screen and centres the arena", () => {
    const layout = fitArena(1280, 800);
    expect(layout.scale).toBeCloseTo(800 / ARENA_HEIGHT);
    expect(layout.offsetY).toBeCloseTo(0);
    expect(layout.offsetX).toBeCloseTo((1280 - ARENA_WIDTH * layout.scale) / 2);
  });

  it("fills the width of a tall phone screen", () => {
    const layout = fitArena(390, 844);
    expect(layout.scale).toBeCloseTo(390 / ARENA_WIDTH);
    expect(layout.offsetX).toBeCloseTo(0);
    expect(layout.offsetY).toBeGreaterThanOrEqual(0);
  });
});
