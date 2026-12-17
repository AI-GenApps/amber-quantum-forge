import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./helpers.testkit";
import { core, createFlickBot } from "./index";

const run = (p1: BotLevel, p2: BotLevel, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createFlickBot(),
    }),
    { minActionsPerSeat: 2 },
  );

describe("27 flick soccer: bot against bot", () => {
  it("plays 50 matches at easy against easy with no error and no timeout", () => {
    const report = run(1, 1, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("27-flick-soccer L1v1: 50/50 finished");
    // 12 flicks each, plus up to 4 extra each, at 17.4 s a flick at the very most
    for (const record of report.records) {
      expect(record.rounds).toBe(1);
      expect(record.ticks).toBeLessThan(32 * (600 + 420 + 24) + 400);
    }
  }, 300_000);

  it("replays the same match from the same seed", () => {
    const options = { core, makeRng, matches: 2, seed: 5, levels: { p1: 1, p2: 1 } } as const;
    const a = runBotMatches({ ...options, seatOneBot: createFlickBot() });
    const b = runBotMatches({ ...options, seatOneBot: createFlickBot() });
    expect(b.records).toEqual(a.records);
  }, 120_000);
});

describe("27 flick soccer: a match through the runner", () => {
  it("refuses the bot seat's input and a flick out of turn, and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 1, makeRng });
      runner.begin();
      for (let i = 0; i < 400; i += 1) runner.tick();
      expect(runner.submit("p2", { type: "release" })).toBe(false);
      expect(runner.submit("p1", { type: "aim", disc: 9, dx: 0, dy: 20 })).toBe(false);
      expect(runner.submit("p1", { type: "aim", disc: 0, dx: 0, dy: 30 })).toBe(true);
      expect(runner.submit("p1", { type: "release" })).toBe(true);
      expect(runner.submit("p1", { type: "cancel" })).toBe(false);
      for (let i = 0; i < 3000; i += 1) runner.tick();
      return runner.log();
    };
    const log = play();
    expect(log.length).toBeGreaterThanOrEqual(4);
    expect(play()).toEqual(log);
  }, 60_000);
});
