import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createMathBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createMathBot(),
    }),
    // a much faster bot can win every question before the slower one answers
    { minActionsPerSeat: 0 },
  );

describe("56 quick math: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("56-quick-math L2v2: 50/50 finished");
  });

  it.each([1, 3] as const)("plays 50 matches of level %s against level 2", (level) => {
    expect(run(level, 2, 50, 10 + level).finished).toBe(50);
    expect(run(2, level, 50, 20 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 100).wins.p1).toBeGreaterThanOrEqual(48);
    expect(run(1, 3, 50, 200).wins.p2).toBeGreaterThanOrEqual(48);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 5, seed: 5, seatOneBot: createMathBot() });
    const b = runBotMatches({ core, makeRng, matches: 5, seed: 5, seatOneBot: createMathBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("56 quick math: a match through the runner", () => {
  it("is a single round ended by the first seat to 10 points, and a rematch re-deals", () => {
    const runner = createMatchRunner({ core, seed: 9, mode: "bot", level: 3, makeRng });
    runner.begin();
    const firstQuestion = () => runner.view("p1")?.text;
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).toBe("p2");
    const before = firstQuestion();
    runner.rematch();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.view("p1")?.index).toBe(1);
    expect(typeof before).toBe("string");
  });

  it("gives the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 12, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 6000; i += 1) {
        const view = runner.view("p1");
        if (view && view.phase === "open" && i % 90 === 0) runner.submit("p1", { answer: 1 });
        runner.tick();
      }
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
