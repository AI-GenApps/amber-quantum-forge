import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createHammerBot } from "./bot";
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
      seatOneBot: createHammerBot(),
    }),
    { minActionsPerSeat: 3 * matches },
  );

describe("59 hammer strike: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error, draw or timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.drawRate).toBe(0);
    expect(report.wins.p1).toBeGreaterThan(5);
    expect(report.wins.p2).toBeGreaterThan(5);
    expect(summariseReport(report)).toContain("59-hammer-strike L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against the same level", (level) => {
    const report = run(level, level, 50, 100 + level);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(35);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(35);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createHammerBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createHammerBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("59 hammer strike: a bot match through the runner", () => {
  it("ignores a tap in the countdown and refuses a second tap in the same swing", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "bot", level: 3, makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap" })).toBe(false);
    while (runner.state().match.phase === "countdown") runner.tick();
    expect(runner.submit("p1", { type: "tap" })).toBe(true);
    expect(runner.submit("p1", { type: "tap" })).toBe(false);
  });

  it("keeps a log that replays", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 97 === 0) runner.submit("p1", { type: "tap" });
        runner.tick();
      }
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
