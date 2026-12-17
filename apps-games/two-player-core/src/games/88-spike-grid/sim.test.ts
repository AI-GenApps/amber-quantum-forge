import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { makeRng } from "./helpers.testkit";
import { core, createSpikeBot } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createSpikeBot(),
    }),
    { minActionsPerSeat: 3 },
  );

const SLOW = 240_000;

describe("88 spike grid: bot against bot", () => {
  it(
    "plays 50 matches at medium against medium with no error and no timeout",
    () => {
      const report = run(2, 2, 50, 1);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
      expect(summariseReport(report)).toContain("88-spike-grid L2v2: 50/50 finished");
    },
    SLOW,
  );

  it.each([
    [1, 1],
    [3, 3],
    [1, 3],
    [3, 1],
  ] as const)(
    "plays 50 matches of level %s against level %s",
    (a, b) => {
      const report = run(a, b, 50, 100 + a * 10 + b);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
    },
    SLOW,
  );

  it(
    "lets the hard bot beat the easy bot from either seat",
    () => {
      expect(run(3, 1, 30, 200).wins.p1).toBeGreaterThanOrEqual(24);
      expect(run(1, 3, 30, 300).wins.p2).toBeGreaterThanOrEqual(24);
    },
    SLOW,
  );

  it(
    "replays the same matches from the same seed",
    () => {
      const play = () =>
        runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createSpikeBot() });
      expect(play().records).toEqual(play().records);
    },
    SLOW,
  );
});
