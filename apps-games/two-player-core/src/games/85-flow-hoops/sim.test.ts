import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createFlowBot } from "./bot";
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
      seatOneBot: createFlowBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("85 flow hoops: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("85-flow-hoops L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard and at easy against easy", () => {
    expect(run(3, 3, 50, 500).finished).toBe(50);
    expect(run(1, 1, 50, 600).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 300).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 400).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("lets the hard bot beat the medium bot most matches", () => {
    const report = run(3, 2, 50, 700);
    expect(report.wins.p1).toBeGreaterThanOrEqual(40);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFlowBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFlowBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("85 flow hoops: a full match through the runner", () => {
  it("is won by the seat that reaches 15 when the other never taps", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "push", side: "left" })).toBe(false); // countdown
    const bot = createFlowBot();
    const rng = makeRng(77);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 40_000) {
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
    expect(match.winner).toBe("p1");
    expect(match.round).toBe(1);
    expect(game?.tanks.p1.count).toBe(15);
    expect(game?.tanks.p2.count).toBe(0);
  });

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0)
          runner.submit("p1", { type: "push", side: i % 22 === 0 ? "left" : "right" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "push", side: "left" })).toBe(false);
      expect(runner.submit("p1", { type: "push", side: "up" } as never)).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
