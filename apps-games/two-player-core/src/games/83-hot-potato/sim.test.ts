import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./helpers.testkit";
import { createPotatoBot, createPotatoCore } from "./index";

describe("83 hot potato: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = assertBotReport(
      runBotMatches({
        core: createPotatoCore(),
        seatOneBot: createPotatoBot(),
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
    expect(report.wins.p1).toBeGreaterThan(5);
    expect(report.wins.p2).toBeGreaterThan(5);
    expect(summariseReport(report)).toContain("83-hot-potato L2v2: 50/50 finished");
  });

  it("finishes 50 matches for the extreme pairings", () => {
    const cells = runLevelMatrix(
      {
        core: createPotatoCore(),
        seatOneBot: createPotatoBot(),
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
    // the steadier thrower holds the potato less, so it wins more often across both seatings
    const [, , hardFirst, easyFirst] = cells;
    const hardWins = (hardFirst?.report.wins.p1 ?? 0) + (easyFirst?.report.wins.p2 ?? 0);
    const easyWins = (hardFirst?.report.wins.p2 ?? 0) + (easyFirst?.report.wins.p1 ?? 0);
    expect(hardWins).toBeGreaterThan(easyWins);
  });

  it("replays the same matches from the same seeds", () => {
    const run = () =>
      runBotMatches({
        core: createPotatoCore(),
        seatOneBot: createPotatoBot(),
        makeRng,
        matches: 5,
        seed: 40,
      });
    expect(run().records).toEqual(run().records);
  });

  it("through a bot match, the bot plays seat 2 by throwing", () => {
    const runner = createMatchRunner({
      core: createPotatoCore(),
      seed: 6,
      mode: "bot",
      level: 1,
      makeRng,
    });
    runner.begin();
    for (let i = 0; i < 4000 && runner.state().match.phase !== "match-end"; i += 1) runner.tick();
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
  });
});
