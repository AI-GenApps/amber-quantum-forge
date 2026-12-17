import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createBeetleBot } from "./bot";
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
      seatOneBot: createBeetleBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("52 beetle ball: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("52-beetle-ball L2v2: 50/50 finished");
  });

  it("plays 50 matches at easy against easy", () => {
    expect(run(1, 1, 50, 100).finished).toBe(50);
  }, 180_000);

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 200).finished).toBe(50);
  }, 180_000);

  it("ends every match within five rounds of 40 s", () => {
    const report = run(2, 2, 20, 7);
    for (const record of report.records) {
      expect(record.rounds).toBeLessThanOrEqual(5);
      expect(record.ticks).toBeLessThan(5 * (2400 + 360) + 4000);
    }
  });

  it("lets the harder bot beat the easier one most of the time, from either seat", () => {
    const first = run(3, 1, 30, 300);
    expect(first.wins.p1).toBeGreaterThanOrEqual(24);
    const second = run(1, 3, 30, 400);
    expect(second.wins.p2).toBeGreaterThanOrEqual(24);
    const third = run(2, 1, 30, 500);
    expect(third.wins.p1).toBeGreaterThan(third.wins.p2);
  }, 180_000);

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createBeetleBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createBeetleBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("52 beetle ball: a match through the runner", () => {
  it("is first to 3 goals when one seat never moves", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", x: 0, y: 1 })).toBe(false);
    const bot = createBeetleBot();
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
    expect(match.scores.p1).toBeGreaterThanOrEqual(match.scores.p2);
  });

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "steer", x: Math.sin(i), y: Math.cos(i) });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "release" })).toBe(false);
      expect(runner.submit("p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
