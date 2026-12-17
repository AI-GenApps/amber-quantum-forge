import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createTrackBot } from "./bot";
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
      seatOneBot: createTrackBot(),
    }),
    { minActionsPerSeat: 10 },
  );

describe("17 track racers: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors + report.timeouts).toBe(0);
    expect(report.wins.p1).toBeGreaterThan(5);
    expect(report.wins.p2).toBeGreaterThan(5);
    expect(summariseReport(report)).toContain("17-track-racers L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    const report = run(level, 1, 50, 100 + level);
    expect(report.finished).toBe(50);
    expect(report.errors + report.timeouts).toBe(0);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createTrackBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createTrackBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("17 track racers: a full match through the runner", () => {
  it("is first to 2 races, at most 3, and ignores input during the countdown", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "throttle", on: true })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const phase = runner.state().match.phase;
      // seat 1 holds the pedal through every race, seat 2 never touches it
      if (phase === "playing") runner.submit("p1", { type: "throttle", on: true });
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(2);
    expect(match.round).toBe(2);
  });

  it("refuses input from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 3000; i += 1) {
        if (i % 120 === 0) runner.submit("p1", { type: "throttle", on: i % 240 === 0 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "throttle", on: true })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
