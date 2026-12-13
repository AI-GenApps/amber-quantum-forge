import { checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  core,
  dailyOptions,
  GAME_ID,
  LEVEL_COUNT,
  levelSeed,
  type Options,
  SAVE_VERSION,
  version,
} from "../src/index";

describe("merge-trails core and the arcade contract", () => {
  it("has the game id and a semver version", () => {
    expect(GAME_ID).toBe("merge-trails");
    expect(core.gameId).toBe(GAME_ID);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(core.dailyOptions).toEqual({ mode: "daily" });
    expect(dailyOptions).toBe(core.dailyOptions);
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("satisfies the contract on 60 seeds, in endless 4x4 and 5x5 and on the daily board", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(checkCoreContract(core, { seed: seed * 7919 })).toEqual([]);
      expect(checkCoreContract(core, { seed, options: { mode: "endless", size: 5 } })).toEqual([]);
      expect(checkCoreContract(core, { seed: seed + 400, options: dailyOptions })).toEqual([]);
    }
  });

  it("satisfies the contract on every level", () => {
    for (let level = 1; level <= LEVEL_COUNT; level += 1) {
      const options: Options = { mode: "level", level };
      expect(checkCoreContract(core, { seed: levelSeed(level), options })).toEqual([]);
      expect(checkCoreContract(core, { seed: level, options, maxMoves: 60 })).toEqual([]);
    }
  });

  it("is free of DOM, network and storage", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
      });
    const banned =
      /\b(document|window|localStorage|sessionStorage|fetch|XMLHttpRequest|Math\.random|Date\.now|new Date|navigator|process)\b/;
    for (const file of walk(join(import.meta.dirname, "..", "src"))) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(banned);
    }
  });
});
