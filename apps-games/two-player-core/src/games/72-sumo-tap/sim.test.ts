import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSumoBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const levels = [1, 2, 3] as const;

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createSumoBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("72 sumo tap: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.drawRate).toBe(0);
    expect(summariseReport(report)).toContain("72-sumo-tap L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSumoBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSumoBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("72 sumo tap: a full match through the runner", () => {
  it("is first to 3 bouts, ignores taps in the countdown and caps taps at 30 a second", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap" })).toBe(false);
    let accepted = 0;
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // p1 hammers every step (the cap drops every other tap); p2 never taps
      if (runner.submit("p1", { type: "tap" })) accepted += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(3);
    expect(match.round).toBe(3);
    expect(accepted).toBeGreaterThan(30);
    expect(accepted).toBeLessThanOrEqual(Math.ceil(steps / 2));
  });

  it("refuses taps from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 4000; i += 1) {
        if (i % 7 === 0) runner.submit("p1", { type: "tap" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "tap" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
