import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createChaseBot } from "./bot";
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
      seatOneBot: createChaseBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("48 cop and robber: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("48-cop-and-robber L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard and at easy against easy", () => {
    expect(run(3, 3, 50, 500).finished).toBe(50);
    expect(run(1, 1, 50, 600).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(30);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(30);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createChaseBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createChaseBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("48 cop and robber: a full match through the runner", () => {
  it("ends after both legs, with the winner or a draw decided by the totals", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", x: 0, y: 1 })).toBe(false); // countdown
    const bot = createChaseBot();
    const rng = makeRng(77);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 20_000) {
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
    expect(game?.legs).toHaveLength(2);
    const totals = game?.totals ?? { p1: 0, p2: 0 };
    const expected = totals.p1 === totals.p2 ? "draw" : totals.p1 > totals.p2 ? "p1" : "p2";
    expect(match.winner).toBe(expected);
  });

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "steer", x: Math.sin(i), y: Math.cos(i) });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "release" })).toBe(false);
      expect(runner.submit("p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
