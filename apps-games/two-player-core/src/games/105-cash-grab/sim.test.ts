import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { core, createCashBot } from "./index";
import { makeRng } from "./test-helpers";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createCashBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("105 cash grab: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.timeouts + report.errors).toBe(0);
    expect(summariseReport(report)).toContain("105-cash-grab L2v2: 50/50 finished");
  });

  it.each([
    [1, 1],
    [3, 3],
    [1, 3],
    [3, 1],
  ] as const)("plays 50 matches of level %i against level %i", (p1, p2) => {
    const report = run(p1, p2, 50, 100 + p1 * 10 + p2);
    expect(report.finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("replays the same matches from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createCashBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createCashBot() });
    expect(b.records).toEqual(a.records);
  });
});
