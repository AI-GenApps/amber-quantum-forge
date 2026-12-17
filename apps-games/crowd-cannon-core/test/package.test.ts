import { readdirSync, readFileSync, statSync } from "node:fs";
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

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

/** The source without comments and string literals, so prose may mention what is banned. */
const code = (file: string): string =>
  readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("purity", () => {
  const files = walk(join(root, "src")).filter((f) => f.endsWith(".ts"));

  it("has no DOM, pixi, storage, network or clock in any source", () => {
    expect(files.length).toBeGreaterThan(20);
    const banned =
      /\b(window|document|pixi|localStorage|sessionStorage|fetch|XMLHttpRequest|navigator|process|performance|Date|setTimeout|setInterval|requestAnimationFrame)\b/;
    for (const file of files) expect(code(file), file).not.toMatch(banned);
  });

  it("uses no randomness, trigonometry, roots or floats in the simulation", () => {
    const sim = files.filter(
      (f) => !/(economy|save|progress|bots)\.ts$/.test(f) && !f.includes("levels"),
    );
    const banned =
      /Math\.(random|sin|cos|tan|atan2?|asin|acos|sqrt|hypot|pow|exp|log\d*|cbrt)\b|\*\*/;
    for (const file of sim) expect(code(file), file).not.toMatch(banned);
    for (const file of files) expect(code(file), file).not.toMatch(/Math\.(random|sin|cos|tan)\b/);
  });

  it("imports only its own modules and the arcade contract", () => {
    for (const file of files) {
      const imports = [...code(file).matchAll(/from "([^"]+)"/g)].map((m) => m[1] as string);
      for (const target of imports) {
        expect(
          target.startsWith(".") || target === "@web-games/arcade-contract",
          `${file}: ${target}`,
        ).toBe(true);
      }
    }
  });

  it("keeps every file short (the repo limit is 800 lines)", () => {
    for (const file of [...files, ...walk(join(root, "test")), ...walk(join(root, "scripts"))]) {
      expect(readFileSync(file, "utf8").split("\n").length, file).toBeLessThanOrEqual(800);
    }
  });
});
