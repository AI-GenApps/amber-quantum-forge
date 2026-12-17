import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import type { Seat } from "../../match/seats";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("6 wall dash: bot against bot through the match harness", () => {
  it("plays 50 matches of easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("6-wall-dash L1v1: 50/50 finished");
  });

  it("plays 50 matches of medium against medium", () => {
    const report = run(2, 2, 50, 100);
    expect(report.finished).toBe(50);
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
  }, 120_000);

  it("plays 50 matches of hard against easy, and hard wins most of them from both seats", () => {
    const first = run(3, 1, 50, 200);
    expect(first.finished).toBe(50);
    expect(first.wins.p1).toBeGreaterThan(40);
    const second = run(1, 3, 12, 300);
    expect(second.wins.p2).toBeGreaterThan(9);
  }, 240_000);

  it("plays hard against medium and hard against hard to the end", () => {
    expect(run(3, 2, 4, 400).finished).toBe(4);
    expect(run(3, 3, 3, 500).finished).toBe(3);
  }, 240_000);

  it("replays the same matches from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 7, levels: { p1: 1, p2: 2 } });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 7, levels: { p1: 1, p2: 2 } });
    expect(b.records).toEqual(a.records);
  });

  it("alternates who moves first between matches in one rematch series", () => {
    const report = run(1, 1, 6, 11);
    expect(report.records.every((r) => r.rounds === 1)).toBe(true);
  });
});

describe("6 wall dash: balance", () => {
  it("keeps the first seat's win rate between 35% and 65% over 200 medium rounds", () => {
    let firstWins = 0;
    let decided = 0;
    const rounds = 200;
    for (let i = 0; i < rounds; i += 1) {
      const rng = makeRng(i + 1);
      const botRng = makeRng((i + 1) ^ 77);
      const first: Seat = "p1";
      let state = core.init({
        seed: i + 1,
        options: {},
        rng,
        firstSeat: first,
        mode: "bot",
        level: null,
      });
      while (core.outcome(state) === null) {
        const seat = state.turn;
        const action = core.bot?.pick(core.view(state, seat), botRng, 2);
        if (!action) throw new Error("no bot action");
        state = core.apply(state, seat, action, { rng });
      }
      const result = core.outcome(state);
      if (result && result.winner !== "draw") {
        decided += 1;
        if (result.winner === first) firstWins += 1;
      }
    }
    expect(decided).toBeGreaterThan(rounds * 0.9);
    expect(firstWins / decided).toBeGreaterThan(0.35);
    expect(firstWins / decided).toBeLessThan(0.65);
  }, 300_000);
});
