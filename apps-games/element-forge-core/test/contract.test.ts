import { checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { core, dailySeed, GAME_ID, SAVE_VERSION, version } from "../src/index";

describe("element-forge core stub", () => {
  it("has the game id and a semver version", () => {
    expect(GAME_ID).toBe("element-forge");
    expect(core.gameId).toBe(GAME_ID);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("satisfies the arcade contract", () => {
    expect(checkCoreContract(core)).toEqual([]);
    expect(checkCoreContract(core, { seed: 987654 })).toEqual([]);
  });

  it("replays a finished game and refuses a tampered one", () => {
    let state = core.newGame(5);
    const moves: number[] = [];
    while (!core.isOver(state)) {
      const move = core.legalMoves(state)[0] as number;
      state = core.applyMove(state, move).state;
      moves.push(move);
    }
    expect(core.replay(5, moves)).toMatchObject({
      valid: true,
      finished: true,
      score: core.scoreOf(state),
    });
    expect(core.replay(5, [...moves, 0]).valid).toBe(false);
    expect(core.replay(5, [99]).valid).toBe(false);
  });

  it("derives one daily seed per date", () => {
    expect(dailySeed("2026-12-13")).toBe(core.dailySeed("2026-12-13"));
    expect(dailySeed("2026-12-13")).not.toBe(dailySeed("2026-12-14"));
  });
});
