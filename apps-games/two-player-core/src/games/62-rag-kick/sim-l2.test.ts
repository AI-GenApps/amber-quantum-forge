import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createRagBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

describe("62 rag kick: bot against bot, level 2", () => {
  it("plays 50 matches with no error and no timeout", () => {
    const report = assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed: 1,
        levels: { p1: 2, p2: 2 },
        seatOneBot: createRagBot(),
      }),
      { minActionsPerSeat: 50 },
    );
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("62-rag-kick L2v2: 50/50 finished");
    expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
    for (const record of report.records) expect(record.rounds).toBeLessThanOrEqual(5);
  }, 600_000);
});
