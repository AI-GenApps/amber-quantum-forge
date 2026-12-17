import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./helpers.testkit";
import { createGatorBot, createGatorCore } from "./index";

describe("70 gobble gators: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = assertBotReport(
      runBotMatches({
        core: createGatorCore(),
        seatOneBot: createGatorBot(),
        makeRng,
        matches: 50,
        seed: 1,
        levels: { p1: 2, p2: 2 },
      }),
      { minActionsPerSeat: 50 },
    );
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.drawRate).toBe(0);
    expect(summariseReport(report)).toContain("70-gobble-gators L2v2: 50/50 finished");
  });

  it("finishes 50 matches for the extreme pairings, and the quicker bot wins more", () => {
    const cells = runLevelMatrix(
      {
        core: createGatorCore(),
        seatOneBot: createGatorBot(),
        makeRng,
        matches: 50,
        seed: 300,
      },
      [
        [1, 1],
        [3, 3],
        [3, 1],
        [1, 3],
      ],
    );
    for (const cell of cells) assertBotReport(cell.report, { minActionsPerSeat: 50 });
    const [, , hardFirst, easyFirst] = cells;
    expect(hardFirst?.report.wins.p1).toBeGreaterThan(hardFirst?.report.wins.p2 ?? 0);
    expect(easyFirst?.report.wins.p2).toBeGreaterThan(easyFirst?.report.wins.p1 ?? 0);
  });

  it("replays the same matches from the same seeds", () => {
    const run = () =>
      runBotMatches({
        core: createGatorCore(),
        seatOneBot: createGatorBot(),
        makeRng,
        matches: 5,
        seed: 40,
      });
    expect(run().records).toEqual(run().records);
  });

  it("through a bot match, the bot plays seat 2 by tapping", () => {
    const runner = createMatchRunner({
      core: createGatorCore(),
      seed: 6,
      mode: "bot",
      level: 1,
      makeRng,
    });
    runner.begin();
    for (let i = 0; i < 3000 && runner.state().match.phase !== "match-end"; i += 1) runner.tick();
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
  });
});
