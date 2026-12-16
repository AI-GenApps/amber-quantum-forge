import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createBowBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createBowBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("50 bow rush: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("50-bow-rush L2v2: 50/50 finished");
  });

  it.each([
    [1, 1],
    [3, 3],
    [1, 3],
    [3, 1],
  ] as const)("plays 50 matches of level %s against level %s", (a, b) => {
    const report = run(a, b, 50, 100 + a * 10 + b);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
  });

  it("lets the hard bot beat the easy bot most of the time, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("ends every match inside the 120 s guard plus a short sudden death", () => {
    const report = run(1, 1, 50, 400);
    for (const record of report.records) expect(record.ticks).toBeLessThan(120 * 60 + 60 * 60);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createBowBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createBowBot() });
    expect(b.records).toEqual(a.records);
  });
});
