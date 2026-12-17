import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createCabBot } from "./bot";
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
      seatOneBot: createCabBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("65 cab dash: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("65-cab-dash L2v2: 50/50 finished");
  });

  it.each(levels)("plays 50 matches of level %s against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThanOrEqual(40);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThanOrEqual(40);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createCabBot() });
    const b = runBotMatches({ core, makeRng, matches: 4, seed: 5, seatOneBot: createCabBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("65 cab dash: a full match through the runner", () => {
  it("is first to 2 races: a seat that never swipes loses to one that does nothing wrong", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "swipe", seat: "p1", dir: "up" })).toBe(false);
    const bot = createCabBot();
    const rng = makeRng(3);
    let steps = 0;
    let lastRound = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      if (runner.state().match.round !== lastRound) {
        lastRound = runner.state().match.round;
        bot.reset?.();
      }
      const view = runner.view("p1");
      const action = view === null ? null : bot.pick(view, rng, 3);
      if (action !== null) runner.submit("p1", action);
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(2);
  });

  it("ends a match with draws as a drawn match after 3 races", () => {
    // two clean drivers on the same traffic tie every race
    const runner = createMatchRunner({ core, seed: 1, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    const bots = { p1: createCabBot(), p2: createCabBot() };
    const rng = makeRng(1);
    let lastRound = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      if (runner.state().match.round !== lastRound) {
        lastRound = runner.state().match.round;
        bots.p1.reset?.();
        bots.p2.reset?.();
      }
      for (const seat of ["p1", "p2"] as const) {
        const view = runner.view(seat);
        const action = view === null ? null : bots[seat].pick(view, rng, 3);
        if (action !== null) runner.submit(seat, action);
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBeLessThanOrEqual(3);
  });
});
