import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("9 super tic tac toe: bot against bot", () => {
  it("plays 50 matches of easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("9-super-tic-tac-toe L1v1: 50/50 finished");
  });

  it("plays 50 matches of medium against medium", () => {
    expect(run(2, 2, 50, 100).finished).toBe(50);
  });

  it("plays 50 matches of medium against easy and medium wins most", () => {
    const report = run(2, 1, 50, 200);
    expect(report.finished).toBe(50);
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
  });

  it("plays 50 matches of easy against hard and hard wins most", () => {
    const report = run(1, 3, 50, 300);
    expect(report.finished).toBe(50);
    expect(report.wins.p2).toBeGreaterThan(report.wins.p1);
  }, 180_000);

  it("plays hard against medium and against hard to the end", () => {
    expect(run(3, 2, 4, 400).finished).toBe(4);
    expect(run(3, 3, 3, 500).finished).toBe(3);
  }, 180_000);

  it("plays one round per match and replays the same matches from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 6, seed: 7, levels: { p1: 1, p2: 2 } });
    const b = runBotMatches({ core, makeRng, matches: 6, seed: 7, levels: { p1: 1, p2: 2 } });
    expect(b.records).toEqual(a.records);
    expect(a.records.every((r) => r.rounds === 1)).toBe(true);
  });
});
