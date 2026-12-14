import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createStampedeBot } from "./bot";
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
      seatOneBot: createStampedeBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("93 stampede: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBeGreaterThanOrEqual(3);
    expect(summariseReport(report)).toContain("93-stampede L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it.each(levels)("plays 50 matches of level %s against itself", (level) => {
    expect(run(level, level, 50, 200 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("can draw a match when equal bots survive every round", () => {
    const report = run(3, 3, 50, 500);
    expect(report.draws).toBeGreaterThan(0);
  });

  it("replays the same match from the same seed", () => {
    const play = () =>
      runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createStampedeBot() });
    expect(play().records).toEqual(play().records);
  });
});

describe("93 stampede: a full match through the runner", () => {
  it("is first to 3 rounds: a seat that never jumps loses 3 rounds and ignores taps in the countdown", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "jump" })).toBe(false);
    const bot = createStampedeBot();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // p1 plays as the hard bot would; p2 never taps
      const view = runner.view("p1");
      if (view !== null && runner.state().match.phase === "playing") {
        const action = bot.pick(view, makeRng(steps), 3);
        if (action !== null) runner.submit("p1", action);
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(3);
    expect(match.round).toBe(3);
  });

  it("refuses taps from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 45 === 0) runner.submit("p1", { type: "jump" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "jump" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
