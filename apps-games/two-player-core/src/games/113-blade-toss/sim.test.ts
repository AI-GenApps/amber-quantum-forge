import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createBladeBot } from "./bot";
import { makeRng } from "./fixtures";
import { core } from "./index";

type Level = 1 | 2 | 3;

const run = (p1: Level, p2: Level, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createBladeBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("113 Blade Toss: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("113-blade-toss L2v2: 50/50 finished");
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
    for (const record of report.records) expect(record.rounds).toBe(1);
  });

  it("plays 50 matches at easy against easy", () => {
    expect(run(1, 1, 50, 100).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    const report = run(3, 3, 50, 200);
    expect(report.finished).toBe(50);
    expect(report.draws).toBeLessThan(50);
  });

  it("ends every match inside the 120 s guard", () => {
    const report = run(2, 2, 20, 7);
    for (const record of report.records) expect(record.ticks).toBeLessThan(7200 + 4000);
  });

  it("lets the harder bot beat the easier one most of the time, from either seat", () => {
    const first = run(3, 1, 30, 300);
    expect(first.wins.p1).toBeGreaterThanOrEqual(24);
    const second = run(1, 3, 30, 400);
    expect(second.wins.p2).toBeGreaterThanOrEqual(24);
    const third = run(2, 1, 30, 500);
    expect(third.wins.p1).toBeGreaterThan(third.wins.p2);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createBladeBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createBladeBot() });
    expect(b.records).toEqual(a.records);
  });
});
