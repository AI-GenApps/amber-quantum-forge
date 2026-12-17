import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSpotBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createSpotBot(),
    }),
    { minActionsPerSeat: 10 },
  );

describe("38 spot kicks: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors + report.timeouts).toBe(0);
    expect(report.wins.p1).toBeGreaterThan(5);
    expect(report.wins.p2).toBeGreaterThan(5);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("38-spot-kicks L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    const report = run(level, 1, 50, 100 + level);
    expect(report.finished).toBe(50);
    expect(report.errors + report.timeouts).toBe(0);
  });

  it("stays a mixed strategy: the hard bot beats the easy bot often but not always", () => {
    const hardFirst = run(3, 1, 50, 200);
    expect(hardFirst.wins.p1).toBeGreaterThan(25);
    expect(hardFirst.wins.p1).toBeLessThan(50);
    const hardSecond = run(1, 3, 50, 300);
    expect(hardSecond.wins.p2).toBeGreaterThan(15);
    expect(hardSecond.wins.p2).toBeLessThan(50);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSpotBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSpotBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("38 spot kicks: a full match through the runner", () => {
  it("is one round, ignores locks in the countdown and between kicks, and ends the match", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "kick", zone: "L" })).toBe(false);
    let steps = 0;
    let refused = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const game = runner.state().game;
      if (runner.state().match.phase === "playing" && game) {
        const kicker = core.view(game, "p1").kicker;
        const keeper = kicker === "p1" ? "p2" : "p1";
        runner.submit(kicker, { type: "kick", zone: "C" });
        // seat 1 scores every kick and saves every kick of seat 2
        runner.submit(keeper, { type: "dive", zone: kicker === "p1" ? "L" : "C" });
        if (game.phase !== "commit" && !runner.submit(kicker, { type: "kick", zone: "L" })) {
          refused += 1;
        }
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).toBe("p1");
    expect(refused).toBeGreaterThan(0);
  });

  it("refuses input from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 4000; i += 1) {
        const game = runner.state().game;
        if (game && i % 40 === 0) {
          const kicker = core.view(game, "p1").kicker;
          runner.submit(
            "p1",
            kicker === "p1" ? { type: "kick", zone: "R" } : { type: "dive", zone: "R" },
          );
        }
        runner.tick();
      }
      expect(runner.submit("p2", { type: "dive", zone: "L" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
