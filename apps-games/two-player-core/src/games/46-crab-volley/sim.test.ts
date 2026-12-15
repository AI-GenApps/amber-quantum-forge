import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createVolleyBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const LEVELS = [1, 2, 3] as const;

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createVolleyBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("46 crab volley: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("46-crab-volley L2v2: 50/50 finished");
  });

  it.each(LEVELS)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it.each(LEVELS)("plays 50 matches of level %s against itself", (level) => {
    expect(run(level, level, 50, 200 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(35);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(35);
  });

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createVolleyBot() });
    expect(play().records).toEqual(play().records);
  });
});
