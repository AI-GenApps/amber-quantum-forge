import { START_FEN } from "@web-games/chess-core";
import { createRng } from "@web-games/kit";
import * as core from "@web-games/two-player-core";
import * as bot from "@web-games/two-player-core/bot";
import * as harness from "@web-games/two-player-core/harness";
import * as input from "@web-games/two-player-core/input";
import * as aim from "@web-games/two-player-core/kits/aim";
import * as card from "@web-games/two-player-core/kits/card";
import * as grid from "@web-games/two-player-core/kits/grid";
import * as physics from "@web-games/two-player-core/kits/physics";
import * as reaction from "@web-games/two-player-core/kits/reaction";
import * as loop from "@web-games/two-player-core/loop";
import * as match from "@web-games/two-player-core/match";
import { describe, expect, it } from "vitest";

describe("workspace imports", () => {
  it("resolves every core subpath from the app", () => {
    expect(match.SEATS).toEqual(["p1", "p2"]);
    expect(bot.BOT_LEVELS).toEqual([1, 2, 3]);
    expect(typeof input.mirrorPoint).toBe("function");
    expect(loop.FIXED_STEP_MS).toBeCloseTo(16.667, 2);
    expect(typeof harness.playBotMatch).toBe("function");
    for (const kit of [grid, card, physics, aim, reaction]) expect(typeof kit).toBe("object");
    expect(typeof core.playBotMatch).toBe("function");
  });

  it("resolves the shared kit and the chess rules", () => {
    expect(createRng(1).int(10)).toBeGreaterThanOrEqual(0);
    expect(START_FEN.startsWith("rnbqkbnr/")).toBe(true);
  });
});
