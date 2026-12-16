import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createFrogBot } from "./bot";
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
      seatOneBot: createFrogBot(),
    }),
    { minActionsPerSeat: 20 },
  );

describe("51 frog flies: bot against bot", () => {
  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
    expect(summariseReport(report)).toContain("51-frog-flies L2v2: 50/50 finished");
  });

  it("plays 50 matches at easy against easy", () => {
    expect(run(1, 1, 50, 100).finished).toBe(50);
  });

  it("plays 50 matches at hard against hard", () => {
    expect(run(3, 3, 50, 200).finished).toBe(50);
  });

  it("ends every match inside the 120 s guard", () => {
    const report = run(2, 2, 20, 7);
    for (const record of report.records) expect(record.ticks).toBeLessThanOrEqual(7200 + 400);
  });

  it("lets the hard bot beat the easy bot more often than it loses, from either seat", () => {
    const first = run(3, 1, 50, 300);
    expect(first.wins.p1).toBeGreaterThan(first.wins.p2);
    const second = run(1, 3, 50, 400);
    expect(second.wins.p2).toBeGreaterThan(second.wins.p1);
  });

  it("replays the same match from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFrogBot() });
    const b = runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createFrogBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("51 frog flies: a match through the runner", () => {
  it("is one round: a lone bot against an idle seat wins it", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    const bot = createFrogBot();
    const rng = makeRng(77);
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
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
    expect(match.round).toBe(1);
  });

  it("refuses the bot seat's input in a bot match and replays the same log", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 40 === 0) runner.submit("p1", { type: "slide", x: 10 + ((i * 3) % 80) });
        if (i % 200 === 0) runner.submit("p1", { type: "shoot" });
        runner.tick();
      }
      expect(runner.submit("p2", { type: "shoot" })).toBe(false);
      expect(runner.submit("p1", { type: "slide", x: Number.NaN })).toBe(false);
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
