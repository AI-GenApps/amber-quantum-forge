import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import {
  createCardChaseCore,
  createChaseBot,
  meta,
  meta as metadata,
  core as sharedCore,
} from "./index";
import { makeRng } from "./test-helpers";

describe("1 card chase: core and metadata", () => {
  it("exposes the core contract and catalog metadata", () => {
    const core = createCardChaseCore();
    expect(core.id).toBe("1-card-chase");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
    expect(core.botThinkTicks).toEqual({ 1: 54, 2: 42, 3: 30 });
    expect(sharedCore.id).toBe(core.id);
    expect(metadata).toBe(meta);
    expect(meta).toEqual({
      id: 1,
      slug: "card-chase",
      name: "Card Chase",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
  });
});

describe("1 card chase: bot vs bot through the match runner", () => {
  it("plays 50 matches at level 2 to the end with no error or timeout", () => {
    const report = runBotMatches({
      core: createCardChaseCore(),
      seatOneBot: createChaseBot(),
      makeRng,
      matches: 50,
      seed: 100,
    });
    assertBotReport(report, { minActionsPerSeat: 50 });
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    console.log(summariseReport(report));
  });

  it("covers every pair of levels and shows strength ordering", () => {
    const cells = runLevelMatrix(
      { core: createCardChaseCore(), seatOneBot: createChaseBot(), makeRng, matches: 50, seed: 9 },
      [
        [1, 1],
        [2, 2],
        [3, 3],
        [3, 1],
        [1, 3],
        [2, 1],
        [1, 2],
      ],
    );
    for (const cell of cells) {
      assertBotReport(cell.report);
      expect(cell.report.finished).toBe(50);
      console.log(summariseReport(cell.report));
    }
    // The stronger level wins more often than the weaker one over both seatings.
    const hard = (cells[3]?.report.wins.p1 ?? 0) + (cells[4]?.report.wins.p2 ?? 0);
    expect(hard).toBeGreaterThan(50);
    const medium = (cells[5]?.report.wins.p1 ?? 0) + (cells[6]?.report.wins.p2 ?? 0);
    expect(medium).toBeGreaterThan(50);
  });

  it("replays identically from the same seed", () => {
    const play = () =>
      runBotMatches({
        core: createCardChaseCore(),
        seatOneBot: createChaseBot(),
        makeRng,
        matches: 3,
        seed: 55,
      }).records;
    expect(play()).toEqual(play());
  });
});
