import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createCastleBot } from "./bot";
import { makeRng } from "./fixtures";
import { castleSmashCore as core } from "./index";

describe("castle smash: bot vs bot", () => {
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
        seatOneBot: createCastleBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(report.draws).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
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
        matches: 30,
        seed: 5,
        levels: { p1: hard, p2: easy },
        seatOneBot: createCastleBot(),
      });
      assertBotReport(report);
      expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    }
  });

  it("a match lasts about a minute or less", () => {
    const report = runBotMatches({
      core,
      makeRng,
      matches: 20,
      seed: 9,
      seatOneBot: createCastleBot(),
    });
    expect(report.meanTicks).toBeGreaterThan(20 * 60);
    expect(report.meanTicks).toBeLessThan(120 * 60 + 600);
  });

  it("is repeatable: same seeds give the same matches", () => {
    const run = () =>
      runBotMatches({ core, makeRng, matches: 6, seed: 21, seatOneBot: createCastleBot() }).records;
    expect(run()).toEqual(run());
  });

  it("replays: the same seed and inputs give the same final state", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 77, mode: "bot", level: 3, makeRng });
      runner.begin();
      const player = createCastleBot();
      const rng = makeRng(1);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 400_000) {
        const { match, game } = runner.state();
        if (match.phase === "playing" && game !== null) {
          const action = player.pick(core.view(game, "p1"), rng, 3);
          if (action) runner.submit("p1", action);
        }
        runner.tick();
        guard += 1;
      }
      return { scores: runner.state().match.scores, log: runner.log() };
    };
    expect(play()).toEqual(play());
  });
});
