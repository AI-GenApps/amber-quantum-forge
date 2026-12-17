import { createRng } from "@web-games/kit";
import {
  assertBotReport,
  type Bot,
  createReactorBot,
  runBotMatches,
  runLevelMatrix,
} from "@web-games/two-player-core";
import { describe, expect, it } from "vitest";
import { pileCore } from "../../shell/sandbox/pile";
import { type TapAction, type TapView, tapCore } from "../../shell/sandbox/tap";

/**
 * The bot-vs-bot harness against the two built-in sandbox games: a turn game with a minimax bot
 * and a real-time game with the reactor bot. Both run through the real match runner.
 */
const makeRng = (seed: number) => createRng(seed);

// The reactor remembers its cue, so seat 1 gets its own copy of the sandbox's bot.
const tapBotForSeatOne = (): Bot<TapView, TapAction | null> =>
  createReactorBot<TapView, TapAction>({
    cue: (view) => String(view.taps[view.you]),
    tick: (view) => view.tick,
    respond: () => ({ type: "tap" }),
  });

describe("harness on the sandbox pile game (turn-based, minimax bot)", () => {
  it("plays 30 matches to the end with no errors", () => {
    const report = runBotMatches({
      core: pileCore,
      makeRng,
      matches: 30,
      seed: 100,
    });
    assertBotReport(report);
    expect(report.finished).toBe(30);
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(30);
  });

  it("hard beats easy when it moves first or second", () => {
    const cells = runLevelMatrix({ core: pileCore, makeRng, matches: 20, seed: 5 }, [
      [3, 1],
      [1, 3],
    ]);
    const [hardFirst, hardSecond] = cells;
    expect(hardFirst?.report.wins.p1).toBeGreaterThan(hardFirst?.report.wins.p2 ?? 0);
    expect(hardSecond?.report.wins.p2).toBeGreaterThan(hardSecond?.report.wins.p1 ?? 0);
  });
});

describe("harness on the sandbox tap game (real-time, reactor bot)", () => {
  it("plays 20 matches to the end, each seat with its own reaction timer", () => {
    const report = runBotMatches({
      core: tapCore,
      makeRng,
      matches: 20,
      seed: 7,
      seatOneBot: tapBotForSeatOne(),
      levels: { p1: 3, p2: 1 },
    });
    assertBotReport(report);
    expect(report.finished).toBe(20);
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    expect(report.records.every((r) => r.actions.p1 > 0 && r.actions.p2 > 0)).toBe(true);
  });
});
