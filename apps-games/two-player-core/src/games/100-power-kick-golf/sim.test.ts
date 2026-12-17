import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { driveBots, makeRng } from "../8-putt-shot/fixtures";
import { core, createPuttBot, POWER_KICK_CONFIG } from "./index";

describe("power kick golf: bots", () => {
  for (const [p1, p2] of [
    [1, 1],
    [2, 2],
    [3, 3],
  ] as const) {
    it(`50 matches at level ${p1} v ${p2} end with no errors`, () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed: 100 * p1,
        levels: { p1, p2 },
        seatOneBot: createPuttBot(POWER_KICK_CONFIG),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
    });
  }

  for (const level of [1, 2, 3] as const) {
    it(`level ${level} sends only legal actions through a whole match`, () => {
      const { state, actions } = driveBots(POWER_KICK_CONFIG, level, 4);
      expect(state.stage).toBe("over");
      const types = new Set(actions.map((a) => a.action.type));
      expect([...types].sort()).toEqual(["aim", "hold", "release"]);
    });
  }

  it("a harder bot beats an easier one more often than not", () => {
    for (const [hard, easy] of [
      [3, 1],
      [2, 1],
    ] as const) {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 20,
        seed: 9,
        levels: { p1: hard, p2: easy },
        seatOneBot: createPuttBot(POWER_KICK_CONFIG),
      });
      assertBotReport(report);
      expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    }
  });

  it("is repeatable: same seeds give the same matches", () => {
    const run = () =>
      runBotMatches({
        core,
        makeRng,
        matches: 5,
        seed: 3,
        seatOneBot: createPuttBot(POWER_KICK_CONFIG),
      }).records;
    expect(run()).toEqual(run());
  });
});
