import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createBowlingBot } from "./bot";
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
      seatOneBot: createBowlingBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("79 ten pin bowling: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("79-ten-pin-bowling L2v2: 50/50 finished");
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
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
  });

  it("lets the hard bot beat the easy bot most of the time, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(35);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(35);
  });

  it("ends every match inside a few minutes of steps", () => {
    const report = run(3, 3, 50, 400);
    // four frames of at most two rolls each (about 6 s a roll) and a few roll-offs: well under 5 minutes
    for (const record of report.records) expect(record.ticks).toBeLessThan(5 * 60 * 60);
  });

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createBowlingBot() });
    expect(play().records).toEqual(play().records);
  });
});
