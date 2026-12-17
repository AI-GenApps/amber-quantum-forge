import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createCheeseBot } from "./bot";
import { GUARD_STEPS } from "./constants";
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
      seatOneBot: createCheeseBot(),
      maxTicks: GUARD_STEPS + 1000,
    }),
    { minActionsPerSeat: 20 },
  );

describe("80 cheese dash: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("80-cheese-dash L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level %s", (level) => {
    expect(run(level, level, 50, 100 + level).finished).toBe(50);
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 200 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(30);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(30);
  });

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createCheeseBot() });
    expect(play().records).toEqual(play().records);
  });
});

describe("80 cheese dash: a full match through the runner", () => {
  it("ignores presses in the countdown and ends one round after the 5th cheese", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "bot", level: 2, makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "press", down: true })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).not.toBeNull();
  });

  it("refuses presses from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 90 === 0) runner.submit("p1", { type: "press", down: (i / 90) % 2 === 0 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "press", down: true })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });

  it("ends a match with a draw when the 150 s guard stops a stalemate of equal cheese", () => {
    const runner = createMatchRunner({ core, seed: 11, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match, game } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(game?.tick).toBe(GUARD_STEPS);
    expect(match.winner).toBe("draw");
  });
});
