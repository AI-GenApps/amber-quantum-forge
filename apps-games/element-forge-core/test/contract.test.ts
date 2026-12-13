import { checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { core, GAME_ID, SAVE_VERSION, version } from "../src/index";

describe("element-forge core and the arcade contract", () => {
  it("has the game id and a semver version", () => {
    expect(GAME_ID).toBe("element-forge");
    expect(core.gameId).toBe(GAME_ID);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(core.dailyOptions).toEqual({});
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("passes the shared conformance check on 40 seeds", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(checkCoreContract(core, { seed, maxMoves: 2000 })).toEqual([]);
    }
    expect(checkCoreContract(core, { seed: 987654 })).toEqual([]);
    expect(checkCoreContract(core, { seed: core.dailySeed("2026-12-13"), maxMoves: 2000 })).toEqual(
      [],
    );
  });
});
