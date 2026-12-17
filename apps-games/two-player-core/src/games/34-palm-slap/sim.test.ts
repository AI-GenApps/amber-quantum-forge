import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createPalmBot } from "./bot";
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
      seatOneBot: createPalmBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("34 palm slap: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.meanRounds).toBe(1);
    expect(summariseReport(report)).toContain("34-palm-slap L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1 and 3", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
    expect(run(level, 3, 50, 200 + level).finished).toBe(50);
  });

  it("plays 50 matches at easy against easy, from a different seed", () => {
    expect(run(1, 1, 50, 900).finished).toBe(50);
  });

  it("has the medium and hard bots beat the easy bot more often than not", () => {
    // a coin picks the first attacker, so a weaker bot still wins the games it starts: use 100
    expect(run(2, 1, 100, 300).wins.p1).toBeGreaterThan(50);
    expect(run(3, 1, 100, 400).wins.p1).toBeGreaterThan(50);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createPalmBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createPalmBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("34 palm slap: a full match through the runner", () => {
  it("is one game to 5 points, ignores taps in the countdown and swaps the start seat on rematch", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap" })).toBe(false);
    const attackers = new Set<string>();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const game = runner.state().game;
      if (game?.phase === "live") {
        // the attacker slaps at once, the defender never dodges: the attacker always scores
        attackers.add(game.attacker);
        runner.submit(game.attacker, { type: "tap" });
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.scores.p1 + match.scores.p2).toBe(1);
    expect(match.winner === "p1" || match.winner === "p2").toBe(true);
    expect(attackers).toEqual(new Set(["p1", "p2"]));
    const firstGame = runner.state().match.firstSeat;
    runner.rematch();
    expect(runner.state().match.firstSeat).not.toBe(firstGame);
  });

  it("ends a game of endless misses in a draw at 40 exchanges", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const game = runner.state().game;
      if (game?.phase === "live" && game.phaseTick === 20) {
        // both tap together: the dodge always covers the slap
        runner.submit("p1", { type: "tap" });
        runner.submit("p2", { type: "tap" });
      }
      runner.tick();
    }
    const { match, game } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("draw");
    expect(game?.exchange).toBe(40);
  });

  it("gives the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 4000; i += 1) {
        if (i % 97 === 0) runner.submit("p1", { type: "tap" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "tap" })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
