import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createRagBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 }, seatOneBot: createRagBot() }),
  );

describe("62 rag kick: matches through the runner", () => {
  it("lets the harder bot beat the easier one most of the time, from either seat", () => {
    expect(run(3, 1, 20, 300).wins.p1).toBeGreaterThanOrEqual(13);
    expect(run(1, 3, 20, 400).wins.p2).toBeGreaterThanOrEqual(13);
    const third = run(2, 1, 20, 500);
    expect(third.wins.p1).toBeGreaterThan(third.wins.p2);
  }, 600_000);

  it("replays the same match from the same seed", () => {
    const go = () =>
      runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createRagBot() }).records;
    expect(go()).toEqual(go());
  });

  it("ends in a draw or a winner after at most five rounds even when nobody scores", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "hop", dir: 1 })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBeLessThanOrEqual(5);
  }, 120_000);

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 61 === 0) runner.submit("p1", { type: "hop", dir: i % 2 === 0 ? 1 : -1 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "hop", dir: 1 })).toBe(false);
      expect(runner.submit("p1", { type: "hop", dir: 0 as never })).toBe(false);
      return runner.log();
    };
    const log = play();
    expect(log.length).toBeGreaterThan(0);
    expect(play()).toEqual(log);
  });
});
