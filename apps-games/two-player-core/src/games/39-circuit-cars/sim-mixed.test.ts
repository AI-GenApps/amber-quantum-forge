import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createCarBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 }, seatOneBot: createCarBot() }),
  );

describe("39 circuit cars: matches through the runner", () => {
  it("lets the harder bot beat the easier one most of the time, from either seat", () => {
    expect(run(3, 1, 20, 300).wins.p1).toBeGreaterThanOrEqual(15);
    expect(run(1, 3, 20, 400).wins.p2).toBeGreaterThanOrEqual(12);
    expect(run(2, 1, 20, 500).wins.p1).toBeGreaterThanOrEqual(15);
    expect(run(1, 2, 20, 600).wins.p2).toBeGreaterThanOrEqual(12);
  }, 300_000);

  it("replays the same match from the same seed", () => {
    const go = () =>
      runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createCarBot() }).records;
    expect(go()).toEqual(go());
  });

  it("holds the cars on the grid through the countdown, then ends by the clock when nobody drives", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "steer", x: 0, y: 1 })).toBe(false);
    for (let i = 0; i < 150; i += 1) runner.tick();
    expect(runner.state().game?.cars.p1.speed).toBe(0);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 20_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
  }, 60_000);

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 900; i += 1) {
        if (i % 17 === 0) runner.submit("p1", { type: "steer", x: Math.sin(i), y: 1 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "release" })).toBe(false);
      expect(runner.submit("p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
      return runner.log();
    };
    const log = play();
    expect(log.length).toBeGreaterThan(0);
    expect(play()).toEqual(log);
  });
});
