import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./helpers.testkit";
import { core, createFlipBot } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createFlipBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("66 flip wrestle: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("66-flip-wrestle L2v2: 50/50 finished");
    for (const record of report.records) {
      expect(record.rounds).toBeGreaterThanOrEqual(3);
      expect(record.rounds).toBeLessThanOrEqual(5);
    }
  });

  it("plays 50 matches at easy against easy", () => {
    expect(run(1, 1, 50, 100).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 200).finished).toBe(50);
  });

  it("lets the harder bot beat the easier one most of the time, from either seat", () => {
    const first = run(3, 1, 30, 300);
    expect(first.wins.p1).toBeGreaterThanOrEqual(24);
    const second = run(1, 3, 30, 400);
    expect(second.wins.p2).toBeGreaterThanOrEqual(18);
    const third = run(2, 1, 30, 500);
    expect(third.wins.p1).toBeGreaterThan(third.wins.p2);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFlipBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFlipBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("66 flip wrestle: a match through the runner", () => {
  it("is first to 3 rounds, refuses the bot seat's input and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 6000 && runner.state().match.phase !== "match-end"; i += 1) {
        if (i % 90 === 0) runner.submit("p1", { type: "hop" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "hop" })).toBe(false);
      return runner.log();
    };
    const log = play();
    expect(log.length).toBeGreaterThan(5);
    expect(play()).toEqual(log);
  });

  it("scores a drawn round as no point", () => {
    const runner = createMatchRunner({
      core,
      seed: 2,
      mode: "friend",
      makeRng,
      config: { maxRounds: 1 },
    });
    runner.begin();
    for (let i = 0; i < 6000 && runner.state().match.phase !== "match-end"; i += 1) runner.tick();
    // nobody hops: the mat shrinks and both drop together
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.state().match.scores).toEqual({ p1: 0, p2: 0 });
    expect(runner.state().match.winner).toBe("draw");
  });
});
