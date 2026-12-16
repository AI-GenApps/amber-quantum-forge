import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, runLevelMatrix, summariseReport } from "../../harness";
import {
  createTriBot,
  createTriMatchCore,
  meta,
  meta as metadata,
  core as sharedCore,
} from "./index";
import { makeRng } from "./test-helpers";
import { createRoundRunner } from "./test-runner";

describe("7 tri-match: core and metadata", () => {
  it("exposes the core contract and catalog metadata", () => {
    const core = createTriMatchCore();
    expect(core.id).toBe("7-tri-match");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(core.passDevice).toBeUndefined();
    expect(sharedCore.id).toBe(core.id);
    expect(metadata).toBe(meta);
    expect(meta).toEqual({
      id: 7,
      slug: "tri-match",
      name: "Tri-Match",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("gives each core its own bot instance", () => {
    expect(createTriMatchCore().bot).not.toBe(createTriMatchCore().bot);
  });
});

describe("7 tri-match: bot vs bot through the match runner", () => {
  it("plays 50 matches at level 2 to the end with no error or timeout", () => {
    const report = runBotMatches({
      core: createTriMatchCore(),
      seatOneBot: createTriBot(),
      makeRng,
      matches: 50,
      seed: 100,
      maxTicks: 200_000,
    });
    assertBotReport(report, { minActionsPerSeat: 50 });
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    console.log(summariseReport(report));
  });

  it("covers every pair of levels for 12 matches each", () => {
    const cells = runLevelMatrix({
      core: createTriMatchCore(),
      seatOneBot: createTriBot(),
      makeRng,
      matches: 12,
      seed: 7,
      maxTicks: 400_000,
    });
    for (const cell of cells) {
      // A hard seat can win all 12 matches before an easy seat acts once.
      assertBotReport(cell.report, { minActionsPerSeat: 0 });
      expect(cell.report.finished).toBe(12);
    }
    const [, , hardVsHard, hardVsEasy] = cells;
    expect(hardVsEasy?.report.wins.p1 ?? 0).toBeGreaterThan(hardVsEasy?.report.wins.p2 ?? 99);
    expect(hardVsHard?.report.finished).toBe(12);
  });

  it("replays identically from the same seed", () => {
    const play = () =>
      runBotMatches({
        core: createTriMatchCore(),
        seatOneBot: createTriBot(),
        makeRng,
        matches: 3,
        seed: 55,
        maxTicks: 200_000,
      }).records;
    expect(play()).toEqual(play());
  });
});

describe("7 tri-match: a match through the runner", () => {
  it("lets a player claim and the bot answer through submit", () => {
    const { runner, finish } = createRoundRunner(21);
    runner.begin();
    expect(finish()).toBe(true);
    expect(runner.state().match.phase).toBe("match-end");
    expect(runner.state().match.winner).not.toBeNull();
  });
});
