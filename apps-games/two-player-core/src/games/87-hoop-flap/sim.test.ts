import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createHoopBot } from "./bot";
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
      seatOneBot: createHoopBot(),
    }),
    { minActionsPerSeat: 100 },
  );

describe("87 hoop flap: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("87-hoop-flap L2v2: 50/50 finished");
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches of hard against hard", () => {
    expect(run(3, 3, 50, 7).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most of the time, from either seat", () => {
    const first = run(3, 1, 50, 200).wins.p1;
    const second = run(1, 3, 50, 300).wins.p2;
    expect(first + second).toBeGreaterThanOrEqual(54);
    expect(first).toBeGreaterThanOrEqual(22);
    expect(second).toBeGreaterThanOrEqual(22);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createHoopBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createHoopBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("87 hoop flap: a full match through the runner", () => {
  it("is one round: ignores flaps in the countdown and ends when a seat scores 10", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "flap" })).toBe(false);
    const bot = createHoopBot();
    const rng = makeRng(77);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const view = runner.view("p1");
      const action = view ? bot.pick(view, rng, 3) : null;
      // p1 is played by the bot's logic; p2 never flaps
      if (action) runner.submit("p1", action);
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).toBe("p1");
  });

  it("refuses flaps from the bot seat in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 40 === 0) runner.submit("p1", { type: "flap" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "flap" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
