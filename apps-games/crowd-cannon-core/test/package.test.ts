import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CANNON_Y,
  FIXED_ONE,
  GAME_ID,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  MAX_RUN_TICKS,
  TICK_RATE,
  toFixed,
  WORLD_COUNT,
} from "../src";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
};

describe("crowd-cannon-core package", () => {
  it("is named for the workspace and depends only on the arcade contract", () => {
    expect(pkg.name).toBe("@web-games/crowd-cannon-core");
    expect(Object.keys(pkg.dependencies ?? {})).toEqual(["@web-games/arcade-contract"]);
  });

  it("exact-pins its dev dependencies and has the expected scripts", () => {
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
    expect(pkg.scripts["test:coverage"]).toBe("vitest run --coverage");
    expect(pkg.scripts["verify:levels"]).toBeTruthy();
  });
});

describe("simulation constants", () => {
  it("match the design document", () => {
    expect(GAME_ID).toBe("crowd-cannon");
    expect(TICK_RATE).toBe(60);
    expect([ARENA_WIDTH, ARENA_HEIGHT, CANNON_Y]).toEqual([1000, 1800, 1680]);
    expect(MAX_RUN_TICKS).toBe(3 * 60 * TICK_RATE);
    expect(LEVEL_COUNT).toBe(WORLD_COUNT * LEVELS_PER_WORLD);
  });

  it("uses integer fixed point that stays exact", () => {
    expect(toFixed(ARENA_WIDTH)).toBe(ARENA_WIDTH * FIXED_ONE);
    expect(Number.isSafeInteger(toFixed(ARENA_HEIGHT) * toFixed(ARENA_HEIGHT))).toBe(true);
  });
});

describe("purity", () => {
  it("has no DOM or pixi dependency in its sources", () => {
    const src =
      readFileSync(join(root, "src", "constants.ts"), "utf8") +
      readFileSync(join(root, "src", "index.ts"), "utf8");
    expect(src).not.toMatch(/\b(window|document|pixi)\b/);
    expect(src).not.toMatch(/Math\.(random|sin|cos)|Date\.now/);
  });
});
