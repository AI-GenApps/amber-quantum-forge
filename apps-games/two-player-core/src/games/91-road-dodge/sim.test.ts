import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createRoadBot } from "./bot";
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
      seatOneBot: createRoadBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("91 road dodge: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(summariseReport(report)).toContain("91-road-dodge L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 500).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot more often than it loses, from either seat", () => {
    const first = run(3, 1, 50, 200);
    expect(first.wins.p1).toBeGreaterThan(first.wins.p2);
    const second = run(1, 3, 50, 300);
    expect(second.wins.p2).toBeGreaterThan(second.wins.p1);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createRoadBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createRoadBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("91 road dodge: a full match through the runner", () => {
  it("is first to 3 rounds when one seat never steers into the open", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", dir: 1 })).toBe(false);
    const bot = createRoadBot();
    const rng = makeRng(77);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const view = runner.view("p1");
      if (runner.state().match.phase === "playing" && view !== null) {
        const action = bot.pick(view, rng, 3);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(3);
  });

  it("refuses steers from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 11 === 0) runner.submit("p1", { type: "steer", dir: i % 22 === 0 ? 1 : -1 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "steer", dir: 1 })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
