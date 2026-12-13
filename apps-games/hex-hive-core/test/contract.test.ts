import { checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { core, dailySeed, GAME_ID, SAVE_VERSION, version } from "../src/index";

describe("hex-hive core", () => {
  it("has the game id, the save version and a semver version", () => {
    expect(GAME_ID).toBe("hex-hive");
    expect(core.gameId).toBe(GAME_ID);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("satisfies the arcade contract", () => {
    expect(checkCoreContract(core)).toEqual([]);
    expect(checkCoreContract(core, { seed: 987654, maxMoves: 2000 })).toEqual([]);
    expect(checkCoreContract(core, { seed: dailySeed("2026-12-13"), maxMoves: 2000 })).toEqual([]);
  });

  it("is a real game, not the stub", () => {
    const state = core.newGame(5);
    expect(state.cells.filter((t) => t !== 0)).toHaveLength(3);
    expect(core.legalMoves(core.newGame(5)).length).toBeGreaterThan(0);
  });
});
