import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("84 dots and boxes: bot against bot", () => {
  it("plays 50 matches of easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("84-dots-and-boxes L1v1: 50/50 finished");
  });

  it("plays 50 matches of medium against easy, and medium wins most", () => {
    const report = run(2, 1, 50, 100);
    expect(report.finished).toBe(50);
    expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
  });

  it("plays 50 matches of easy against medium, and medium wins most", () => {
    const report = run(1, 2, 50, 200);
    expect(report.finished).toBe(50);
    expect(report.wins.p2).toBeGreaterThan(report.wins.p1);
  });

  it("plays 50 matches of hard against easy from both seats, and hard wins them all", () => {
    const first = run(3, 1, 25, 300);
    const second = run(1, 3, 25, 400);
    expect(first.finished + second.finished).toBe(50);
    expect(first.wins.p1 + second.wins.p2).toBe(50);
  });

  it("plays 50 matches of hard against medium from both seats, and hard wins most", () => {
    const first = run(3, 2, 25, 500);
    const second = run(2, 3, 25, 600);
    expect(first.finished + second.finished).toBe(50);
    expect(first.wins.p1 + second.wins.p2).toBeGreaterThan(30);
  });

  it("plays hard against hard to the end", () => {
    const report = run(3, 3, 20, 700);
    expect(report.finished).toBe(20);
    expect(report.draws).toBe(0);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    expect(b.records).toEqual(a.records);
  });
});
