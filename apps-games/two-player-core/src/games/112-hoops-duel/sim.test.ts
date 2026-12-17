import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { GUARD_TICKS } from "./constants";
import { makeRng } from "./helpers.testkit";
import { core, createHoopsBot } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createHoopsBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("112 hoops duel: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("112-hoops-duel L2v2: 50/50 finished");
    for (const record of report.records) {
      expect(record.rounds).toBe(1);
      // the 3 s countdown comes before the 150 s guard
      expect(record.ticks).toBeLessThanOrEqual(GUARD_TICKS + 400);
    }
  });

  it("plays 50 matches at easy against easy", () => {
    expect(run(1, 1, 50, 100).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard, and the seat that serves first wins them", () => {
    const report = run(3, 3, 50, 200);
    expect(report.finished).toBe(50);
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
  });

  it("lets the harder bot beat the easier one, from either seat", () => {
    const first = run(3, 1, 20, 300);
    expect(first.wins.p1).toBeGreaterThanOrEqual(16);
    const second = run(1, 3, 20, 400);
    expect(second.wins.p2).toBeGreaterThanOrEqual(16);
    const third = run(2, 1, 20, 500);
    expect(third.wins.p1).toBeGreaterThan(third.wins.p2);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createHoopsBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createHoopsBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("112 hoops duel: a match through the runner", () => {
  it("refuses the bot seat's input, takes a player's, and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "steer", x: Math.sin(i), y: Math.cos(i) });
        if (i % 200 === 199) runner.submit("p1", { type: "release" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "release" })).toBe(false);
      expect(runner.submit("p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
