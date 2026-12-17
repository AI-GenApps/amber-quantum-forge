import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createReelBot } from "./bot";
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
      seatOneBot: createReelBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("77 reel race: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("77-reel-race L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 500).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createReelBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createReelBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("77 reel race: a full match through the runner", () => {
  it("is a single round to 25 points that ends the match", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap" })).toBe(false);
    const bot = createReelBot();
    const rng = makeRng(5);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const view = runner.view("p1");
      if (runner.state().match.phase === "playing" && view !== null) {
        const action = bot.pick(view, rng, 3);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    const { match, game } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).toBe("p1");
    expect(game?.seats.p1.points).toBeGreaterThanOrEqual(25);
  });

  it("ends a match nobody plays after 180 s with a draw", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    expect(runner.state().match.winner).toBe("draw");
  });

  it("refuses taps from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 9 === 0) runner.submit("p1", { type: "tap" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "tap" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
