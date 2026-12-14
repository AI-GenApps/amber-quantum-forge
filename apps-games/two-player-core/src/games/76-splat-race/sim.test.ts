import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSplatBot } from "./bot";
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
      seatOneBot: createSplatBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("76 splat race: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBeLessThanOrEqual(3);
    expect(summariseReport(report)).toContain("76-splat-race L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 500).finished).toBe(50);
  });

  it("lets a higher level beat a lower one nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(45);
    expect(run(2, 1, 50, 400).wins.p1).toBeGreaterThanOrEqual(45);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createSplatBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createSplatBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("76 splat race: a full match through the runner", () => {
  it("is first to 2 rounds, ignores sticks in the countdown and ends rounds after 45 s", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "stick", x: 0, y: -1 })).toBe(false);
    let steps = 0;
    const ends: number[] = [];
    runner.subscribe((event) => {
      if (event.type === "round-end") ends.push(runner.state().game?.tick ?? 0);
    });
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      // seat 1 drives up and sweeps sideways; seat 2 never touches the screen
      if (runner.state().match.phase === "playing")
        runner.submit("p1", { type: "stick", x: 1, y: -0.2 });
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(2);
    expect(match.round).toBe(2);
    expect(ends).toEqual([2700, 2700]);
  });

  it("gives a drawn match when every round is drawn", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.winner).toBe("draw");
    expect(match.round).toBe(3);
    expect(match.scores).toEqual({ p1: 0, p2: 0 });
  });

  it("refuses sticks from the bot seat in a bot match and gives the same log for the same seed", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 90 === 0) runner.submit("p1", { type: "stick", x: Math.sin(i), y: -0.5 });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "stick", x: 0, y: 0 })).toBe(false);
      return runner.log();
    };
    const log = play();
    expect(log.length).toBeGreaterThan(10);
    expect(log.some((entry) => entry.bot)).toBe(true);
    expect(play()).toEqual(log);
  });
});
