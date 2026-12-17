import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createIceBot } from "./bot";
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
      seatOneBot: createIceBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("115 ice waddle: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("115-ice-waddle L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(33);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(33);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createIceBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createIceBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("115 ice waddle: a full match through the runner", () => {
  it("is one scoring match: the seat that grabs 30 fish wins it", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "release", seat: "p1" })).toBe(false);
    let steps = 0;
    const bot = createIceBot();
    const rng = makeRng(3);
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const view = runner.view("p1");
      const action = view === null ? null : bot.pick(view, rng, 3);
      if (action !== null) runner.submit("p1", action);
      runner.tick();
    }
    const { match, game } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).toBe("p1");
    expect(game?.count.p1).toBe(30);
  });

  it("ends a match with nobody playing as a drawn match at the 120 s guard", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    expect(runner.state().match.winner).toBe("draw");
  });
});
