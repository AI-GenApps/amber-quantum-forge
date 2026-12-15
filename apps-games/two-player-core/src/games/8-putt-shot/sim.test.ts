import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./fixtures";
import { puttShotCore as core, createPuttBot, PUTT_SHOT_CONFIG } from "./index";

describe("putt shot: bot vs bot", () => {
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
        seatOneBot: createPuttBot(PUTT_SHOT_CONFIG),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(report.meanRounds).toBe(1);
      expect(summariseReport(report)).toContain("50/50 finished");
    });
  }

  it("a harder bot beats an easier one more often than not", () => {
    for (const [hard, easy] of [
      [3, 1],
      [2, 1],
      [3, 2],
    ] as const) {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 40,
        seed: 5,
        levels: { p1: hard, p2: easy },
        seatOneBot: createPuttBot(PUTT_SHOT_CONFIG),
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
        matches: 6,
        seed: 21,
        seatOneBot: createPuttBot(PUTT_SHOT_CONFIG),
      }).records;
    expect(run()).toEqual(run());
  });

  it("replays: the same seed and inputs give the same final scores and log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 77, mode: "bot", level: 3, makeRng });
      runner.begin();
      const player = createPuttBot(PUTT_SHOT_CONFIG);
      const rng = makeRng(1);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 400_000) {
        const { match, game } = runner.state();
        if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
          const action = player.pick(core.view(game, "p1"), rng, 3);
          if (action) runner.submit("p1", action);
        }
        runner.tick();
        guard += 1;
      }
      return { scores: runner.state().match.scores, log: runner.log() };
    };
    const a = play();
    expect(a.log.length).toBeGreaterThan(10);
    expect(a).toEqual(play());
  });
});
