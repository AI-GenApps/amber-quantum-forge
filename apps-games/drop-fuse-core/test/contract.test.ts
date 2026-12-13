import { checkCoreContract, MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { core, dailySeed, GAME_ID, SAVE_VERSION, version } from "../src/index";
import { greedyPolicy, play } from "./helpers/play";

describe("drop-fuse core", () => {
  it("has the game id, save version and a semver version", () => {
    expect(GAME_ID).toBe("drop-fuse");
    expect(core.gameId).toBe(GAME_ID);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(core.dailyOptions).toEqual({});
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("satisfies the arcade contract on many seeds", () => {
    for (let seed = 0; seed < 60; seed += 1) {
      expect(checkCoreContract(core, { seed: seed * 7919 })).toEqual([]);
    }
    expect(checkCoreContract(core, { seed: 4_294_967_295, maxMoves: 3000 })).toEqual([]);
    expect(checkCoreContract(core, { seed: 5, options: {} })).toEqual([]);
  });

  it("keeps the encoded moves of a long game far below the size cap", () => {
    const { moves } = play(1, greedyPolicy, 3000);
    expect(moves.length).toBeGreaterThan(1000);
    const encoded = core.encodeMoves(moves);
    expect(encoded).toHaveLength(moves.length);
    expect(encoded.length).toBeLessThan(MAX_ENCODED_LENGTH);
  });
});

describe("daily seed", () => {
  it("is stable, per date, and the one of the contract helper", () => {
    expect(dailySeed("2026-12-13")).toBe(316764716);
    expect(core.dailySeed("2026-12-13")).toBe(dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-14")).not.toBe(dailySeed("2026-12-13"));
  });

  it("rejects things that are not a UTC date", () => {
    for (const bad of ["2026-13-01", "2026-02-30", "today", "", "2026-1-1"]) {
      expect(() => dailySeed(bad)).toThrow(RangeError);
    }
  });

  it("always starts a playable board", () => {
    const start = Date.UTC(2026, 0, 1);
    for (let day = 0; day < 400; day += 1) {
      const date = new Date(start + day * 86_400_000).toISOString().slice(0, 10);
      const state = core.newGame(core.dailySeed(date), core.dailyOptions);
      expect(core.isOver(state)).toBe(false);
      expect(core.legalMoves(state)).toHaveLength(5);
    }
  });
});
