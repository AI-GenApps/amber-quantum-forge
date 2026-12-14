import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createMoleBot } from "./bot";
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
      seatOneBot: createMoleBot(),
    }),
    { minActionsPerSeat: 30 },
  );

describe("43 mole pop: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.drawRate).toBe(0);
    expect(summariseReport(report)).toContain("43-mole-pop L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot almost every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createMoleBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createMoleBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("43 mole pop: a full match through the runner", () => {
  it("is a single round to 30 points and ignores taps in the countdown", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "bot", level: 3, makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap", hole: 0 })).toBe(false);
    const mine = createMoleBot();
    const rng = makeRng(9);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const view = runner.view("p1");
      if (view) {
        const action = mine.pick(view, rng, 3);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).not.toBe("draw");
  });

  it("refuses the bot seat to a player and keeps a log that replays", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i === 400) expect(runner.submit("p2", { type: "tap", hole: 1 })).toBe(false);
        if (i % 11 === 0) runner.submit("p1", { type: "tap", hole: i % 9 });
        runner.tick();
      }
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
