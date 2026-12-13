import { ARCADE_GAMES, checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { createArcadeRegistry, defaultArcadeRegistry } from "../registry";
import { FAKE_GAME_ID, fakeCore } from "./fake-core";

describe("arcade registry", () => {
  it("holds exactly the five games, each filed under its own core's id", () => {
    expect(defaultArcadeRegistry.ids().sort()).toEqual(ARCADE_GAMES.map((g) => g.id).sort());
    for (const { id } of ARCADE_GAMES) {
      const entry = defaultArcadeRegistry.get(id);
      expect(entry?.core.gameId).toBe(id);
      expect(entry?.gameId).toBe(id);
    }
  });

  it("derives a distinct daily seed per game and date from the cores", () => {
    const seeds = new Set<number>();
    for (const { id } of ARCADE_GAMES) {
      const core = defaultArcadeRegistry.get(id)?.core;
      seeds.add(core?.dailySeed("2026-12-13") ?? -1);
      expect(core?.dailySeed("2026-12-13")).toBe(core?.dailySeed("2026-12-13"));
    }
    expect(seeds.size).toBe(ARCADE_GAMES.length);
  });

  it("answers null for anything that is not registered", () => {
    for (const id of ["", "chess", "2048", "__proto__", "constructor", "Tide-Tiles"]) {
      expect(defaultArcadeRegistry.get(id)).toBeNull();
    }
  });

  it("builds registries from entries (the test fake core obeys the contract)", () => {
    expect(checkCoreContract(fakeCore, { maxMoves: 6 })).toEqual([]);
    const registry = createArcadeRegistry([
      { gameId: FAKE_GAME_ID, core: fakeCore, dailyRequiresFinish: true },
    ]);
    expect(registry.ids()).toEqual([FAKE_GAME_ID]);
    expect(registry.get("tide-tiles")).toBeNull();
  });
});
