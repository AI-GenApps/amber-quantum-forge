import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createTimberBot } from "./bot";
import { makeRng } from "./helpers.testkit";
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
      seatOneBot: createTimberBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("57 timber tap: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("57-timber-tap L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createTimberBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createTimberBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("57 timber tap: a full match through the runner", () => {
  it("ignores chops in the countdown, caps the rate, and is first to 3 rounds", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "chop", side: "left" })).toBe(false);
    let accepted = 0;
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // p1 hammers every step on its safe side (the cap drops three taps of four); p2 never chops
      const game = runner.state().game;
      const next = game?.trees.p1[(game?.chopped.p1 ?? 0) + 1];
      const side = next === "left" ? "right" : "left";
      if (runner.submit("p1", { type: "chop", side })) accepted += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(3);
    expect(match.round).toBe(3);
    expect(accepted).toBe(75);
    expect(accepted).toBeLessThanOrEqual(Math.ceil(steps / 4));
  });

  it("refuses chops from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "chop", side: "left" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "chop", side: "left" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
