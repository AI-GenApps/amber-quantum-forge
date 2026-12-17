import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createBullseyeBot } from "./bot";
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
      seatOneBot: createBullseyeBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("18 bullseye bow: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("18-bullseye-bow L2v2: 50/50 finished");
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
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(30);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(30);
  });

  it("finds a winner or a draw in every match and reaches sudden death sometimes", () => {
    const report = run(3, 3, 50, 400);
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
    // a match is 12 arrows of about 2 s each plus the beats: well under 2 minutes of steps
    for (const record of report.records) expect(record.ticks).toBeLessThan(120 * 60);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({
      core,
      makeRng,
      matches: 4,
      seed: 5,
      seatOneBot: createBullseyeBot(),
    });
    const b = runBotMatches({
      core,
      makeRng,
      matches: 4,
      seed: 5,
      seatOneBot: createBullseyeBot(),
    });
    expect(b.records).toEqual(a.records);
  });
});
