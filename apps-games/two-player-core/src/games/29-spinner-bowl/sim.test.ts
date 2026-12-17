import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSpinnerBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const levels = [1, 2, 3] as const;

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({
      core,
      makeRng,
      matches,
      seed,
      levels: { p1, p2 },
      seatOneBot: createSpinnerBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("29 spinner bowl: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("29-spinner-bowl L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(35);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(35);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSpinnerBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createSpinnerBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("29 spinner bowl: a full match through the runner", () => {
  it("is first to 4 rounds: a seat that drives straight at the rim loses every round", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", seat: "p1", x: 0, y: 1 })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      // seat 2 drives straight toward the far rim (its own "up" is away from the rival)
      runner.submit("p2", { type: "steer", seat: "p2", x: 0, y: -1 });
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(4);
  });
});
