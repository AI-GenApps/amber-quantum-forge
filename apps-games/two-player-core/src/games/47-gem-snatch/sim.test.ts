import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createGemBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
  assertBotReport(
    runBotMatches({ core, makeRng, matches, seed, levels: { p1, p2 }, seatOneBot: createGemBot() }),
    { minActionsPerSeat: 10 },
  );

describe("47 gem snatch: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.drawRate).toBe(0);
    expect(summariseReport(report)).toContain("47-gem-snatch L2v2: 50/50 finished");
    expect(report.records.every((r) => Math.max(r.scores.p1, r.scores.p2) >= 5)).toBe(true);
  });

  it.each([1, 2, 3] as const)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot most matches, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createGemBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createGemBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("47 gem snatch: a full match through the runner", () => {
  it("is first to 5 grabs: a seat that never grabs loses, and a false start gives the point away", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "grab" })).toBe(false);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const view = runner.view("p1");
      // p1 grabs the moment the lid is open; p2 jumps the gun on every wait
      if (view?.phase === "cued") runner.submit("p1", { type: "grab" });
      if (view?.phase === "waiting" && view.tick % 30 === 0) runner.submit("p2", { type: "grab" });
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(5);
    expect(match.scores.p2).toBe(0);
    expect(match.round).toBe(5);
  });

  it("rejects the bot seat to a player and keeps a log that replays", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 2500; i += 1) {
        if (i === 300) expect(runner.submit("p2", { type: "grab" })).toBe(false);
        if (runner.view("p1")?.phase === "cued") runner.submit("p1", { type: "grab" });
        runner.tick();
      }
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
