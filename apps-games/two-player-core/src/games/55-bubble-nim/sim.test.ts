import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 } }));

describe("55 bubble nim: bot against bot", () => {
  it("plays 50 matches of easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("55-bubble-nim L1v1: 50/50 finished");
  });

  it("plays 50 matches of each other pairing of levels to the end", () => {
    for (const [p1, p2] of [
      [2, 2],
      [3, 3],
      [1, 3],
      [3, 1],
      [2, 3],
      [1, 2],
    ] as const) {
      expect(run(p1, p2, 50, 100 + p1 * 10 + p2).finished).toBe(50);
    }
  });

  it("lets hard beat easy in most matches, from either seat", () => {
    const a = run(3, 1, 50, 300);
    const b = run(1, 3, 50, 400);
    expect(a.wins.p1).toBeGreaterThan(40);
    expect(b.wins.p2).toBeGreaterThan(40);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 7, levels: { p1: 1, p2: 2 } });
    expect(b.records).toEqual(a.records);
  });
});
