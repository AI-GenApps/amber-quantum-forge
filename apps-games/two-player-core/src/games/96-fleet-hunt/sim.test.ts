import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("96 fleet hunt: bot against bot through the match harness", () => {
  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
  ] as const)("plays 50 matches of level %s against level %s with no error, no timeout and no draw", (p1, p2) => {
    const report = run(p1, p2, 50, 10 * p1 + p2);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.draws).toBe(0);
    expect(report.wins.p1 + report.wins.p2).toBe(50);
    expect(summariseReport(report)).toContain(`96-fleet-hunt L${p1}v${p2}: 50/50 finished`);
  });

  it("lets a stronger level win most matches, from either seat", () => {
    const hardFirst = run(3, 1, 50, 300);
    expect(hardFirst.wins.p1).toBeGreaterThan(40);
    const hardSecond = run(1, 3, 50, 400);
    expect(hardSecond.wins.p2).toBeGreaterThan(40);
    expect(run(2, 1, 50, 500).wins.p1).toBeGreaterThan(30);
  });

  it("takes at least the four placement and several shot actions per match", () => {
    const report = run(2, 2, 10, 600);
    for (const record of report.records) {
      expect(record.actions.p1 + record.actions.p2).toBeGreaterThan(14);
      expect(record.rounds).toBe(1);
    }
  });

  it("replays the same matches from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 5, seed: 7, levels: { p1: 2, p2: 3 } });
    const b = runBotMatches({ core, makeRng, matches: 5, seed: 7, levels: { p1: 2, p2: 3 } });
    expect(b.records).toEqual(a.records);
  });
});
