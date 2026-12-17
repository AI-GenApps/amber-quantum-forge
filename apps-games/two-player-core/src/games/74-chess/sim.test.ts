import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 }, maxTicks: 5_000_000 }),
  );

describe("74 chess: bot against bot", () => {
  it("plays 50 matches of easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("74-chess L1v1: 50/50 finished");
  });

  it("plays 50 matches of medium against easy from both seats, and medium wins most", () => {
    const first = run(2, 1, 25, 100);
    const second = run(1, 2, 25, 200);
    expect(first.finished + second.finished).toBe(50);
    expect(first.wins.p1 + second.wins.p2).toBeGreaterThan(25);
  }, 300_000);

  it("plays hard against easy and medium to the end, and hard wins most against easy", () => {
    const easy = run(3, 1, 4, 300);
    const easyTwo = run(1, 3, 4, 400);
    expect(easy.wins.p1 + easyTwo.wins.p2).toBeGreaterThanOrEqual(6);
    expect(run(3, 2, 2, 500).finished).toBe(2);
    expect(run(3, 3, 1, 600).finished).toBe(1);
  }, 300_000);

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    expect(b.records).toEqual(a.records);
  });
});
