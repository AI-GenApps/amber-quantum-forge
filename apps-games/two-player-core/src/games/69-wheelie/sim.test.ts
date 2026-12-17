import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createWheelieBot } from "./bot";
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
      seatOneBot: createWheelieBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("69 wheelie: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBeGreaterThanOrEqual(2);
    expect(report.meanRounds).toBeLessThanOrEqual(3);
    expect(summariseReport(report)).toContain("69-wheelie L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it.each(levels)("plays 50 matches of level %s against itself", (level) => {
    expect(run(level, level, 50, 200 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createWheelieBot() });
    expect(play().records).toEqual(play().records);
  });
});

describe("69 wheelie: a full match through the runner", () => {
  it("plays best of 3 and ignores holds in the countdown", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "hold", throttle: true, brake: false })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // p1 holds the throttle all the way (it loops out); p2 never touches a pedal
      runner.submit("p1", { type: "hold", throttle: true, brake: false });
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBeLessThanOrEqual(3);
    expect(match.scores.p1).toBe(2);
    expect(match.winner).toBe("p1");
  });

  it("refuses holds from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1200; i += 1) {
        if (i % 40 === 0)
          runner.submit("p1", { type: "hold", throttle: (i / 40) % 2 === 0, brake: false });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "hold", throttle: true, brake: false })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
