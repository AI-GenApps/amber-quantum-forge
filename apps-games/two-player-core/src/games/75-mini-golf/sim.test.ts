import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { planTop } from "../8-putt-shot/bot-top";
import { driveBots, makeRng, startState } from "../8-putt-shot/fixtures";
import { simulateShot } from "../8-putt-shot/flight";
import type { TopCourse } from "../8-putt-shot/types";
import { view } from "../8-putt-shot/view";
import { core, createPuttBot, MINI_GOLF_CONFIG } from "./index";

describe("mini golf: bots", () => {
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
        seatOneBot: createPuttBot(MINI_GOLF_CONFIG),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
    });
  }

  for (const level of [1, 2, 3] as const) {
    it(`level ${level} sends only legal actions through a whole match`, () => {
      const { state, actions } = driveBots(MINI_GOLF_CONFIG, level, 6);
      expect(state.stage).toBe("over");
      expect(new Set(actions.map((a) => a.action.type))).toEqual(new Set(["aim", "release"]));
      expect(state.history.length).toBeGreaterThanOrEqual(2);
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
        seatOneBot: createPuttBot(MINI_GOLF_CONFIG),
      });
      assertBotReport(report);
      expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    }
  });

  it("the hard bot times the sliding gate: its planned stroke drops in at the step it will hit", () => {
    const base = { ...startState(MINI_GOLF_CONFIG, 1), hole: 6 };
    const course = base.courses[6] as TopCourse;
    const lie = { x: course.tee.x, y: course.tee.y };
    for (const releaseAt of [10, 40, 80, 120]) {
      const state = { ...base, tick: releaseAt - 31, lies: { p1: lie, p2: lie } };
      const planned = planTop(MINI_GOLF_CONFIG, view(state, "p1"), makeRng(4), 3, releaseAt);
      const result = simulateShot(MINI_GOLF_CONFIG, course, lie, planned.shot, releaseAt);
      expect(result.end).toBe("holed");
    }
  });

  it("is repeatable: same seeds give the same matches", () => {
    const run = () =>
      runBotMatches({
        core,
        makeRng,
        matches: 5,
        seed: 3,
        seatOneBot: createPuttBot(MINI_GOLF_CONFIG),
      }).records;
    expect(run()).toEqual(run());
  });
});
