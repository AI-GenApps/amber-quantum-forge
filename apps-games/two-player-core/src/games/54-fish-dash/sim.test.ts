import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createFishBot } from "./bot";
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
      seatOneBot: createFishBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("54 fish dash: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(summariseReport(report)).toContain("54-fish-dash L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it.each(levels)("plays 50 matches of level %s against itself", (level) => {
    expect(run(level, level, 50, 200 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("lets hard beat medium more often than it loses", () => {
    const report = run(3, 2, 50, 500);
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFishBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFishBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("54 fish dash: a full match through the runner", () => {
  it("is first to 2 rounds when one seat never steers", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", x: 30 })).toBe(false);
    const bot = createFishBot();
    const rng = makeRng(77);
    let steps = 0;
    let lastRound = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const { match } = runner.state();
      if (match.round !== lastRound) {
        lastRound = match.round;
        bot.reset?.();
      }
      const view = runner.view("p1");
      if (match.phase === "playing" && view !== null) {
        const action = bot.pick(view, rng, 3);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(2);
  });

  it("refuses steers from the bot seat's rival input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "steer", x: (i * 7) % 100 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "steer", x: 10 })).toBe(false);
      expect(runner.submit("p1", { type: "steer", x: Number.NaN })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
