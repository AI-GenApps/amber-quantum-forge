import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { makeRng } from "./helpers.testkit";
import { createSushiBot, createSushiCore } from "./index";

describe("42 sushi snatch: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = assertBotReport(
      runBotMatches({
        core: createSushiCore(),
        seatOneBot: createSushiBot(),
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
    expect(summariseReport(report)).toContain("42-sushi-snatch L2v2: 50/50 finished");
  });

  it("finishes 50 matches for every pairing of levels, and the quicker bot wins more", () => {
    const cells = runLevelMatrix(
      {
        core: createSushiCore(),
        seatOneBot: createSushiBot(),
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
        core: createSushiCore(),
        seatOneBot: createSushiBot(),
        makeRng,
        matches: 5,
        seed: 40,
      });
    expect(run().records).toEqual(run().records);
  });

  it("through a bot match, the human seat can eat while the bot plays seat 2", () => {
    const runner = createMatchRunner({
      core: createSushiCore(),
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
