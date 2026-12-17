import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createCarromBot } from "./bot";
import { makeRng } from "./fixtures";
import { core } from "./index";

/** Physics sims are heavy under coverage on a busy machine, so the long runs get a long timeout. */
const SLOW = 600_000;

describe("86 Carrom: bot vs bot, easy", () => {
  it(
    "plays 50 matches at level 1 v 1 with no error and no timeout",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed: 100,
        levels: { p1: 1, p2: 1 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(report, { minActionsPerSeat: 100 });
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("86-carrom L1v1: 50/50 finished");
      expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
      for (const record of report.records) expect(record.rounds).toBe(1);
    },
    SLOW,
  );

  it(
    "is repeatable: the same seeds give the same matches",
    () => {
      const run = () =>
        runBotMatches({
          core,
          makeRng,
          matches: 3,
          seed: 21,
          levels: { p1: 1, p2: 1 },
          seatOneBot: createCarromBot(),
        }).records;
      expect(run()).toEqual(run());
    },
    SLOW,
  );
});
