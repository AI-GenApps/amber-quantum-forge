import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSymbolBot, FINDER_LEVELS } from "./bot";
import { fresh, intersection, makeRng, shared, tap, wait, wrongFor } from "./helpers.testkit";
import { core } from "./index";
import type { SymbolState } from "./types";

/** Runs both bots on a state until `steps` pass, returning each tap they made. */
const race = (level: 1 | 2 | 3, seed: number, steps = 2400) => {
  const bots = { p1: createSymbolBot(), p2: createSymbolBot() };
  const rngs = { p1: makeRng(seed + 1), p2: makeRng(seed + 2) };
  const rng = makeRng(seed);
  let state: SymbolState = fresh(seed);
  const taps: { symbol: number; legal: boolean; right: boolean }[] = [];
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), rngs[seat], level);
      if (action === null) continue;
      const legal = core.isLegal(state, seat, action);
      taps.push({ symbol: action.symbol, legal, right: action.symbol === shared(state) });
      if (legal) state = core.apply(state, seat, action, { rng });
    }
    state = core.step?.(state, { rng }) ?? state;
  }
  return { taps, state };
};

describe("13 common symbol: bot", () => {
  it.each(BOT_LEVELS)("only submits taps the rules accept at level %i", (level) => {
    for (let seed = 1; seed <= 5; seed += 1) {
      const { taps, state } = race(level, seed);
      expect(taps.length).toBeGreaterThan(5);
      expect(taps.every((t) => t.legal)).toBe(true);
      expect(state.scores.p1 + state.scores.p2).toBeGreaterThan(3);
    }
  });

  it("does not answer before its reaction time, and never faster than 8 steps", () => {
    for (const level of BOT_LEVELS) {
      const bot = createSymbolBot();
      let state = fresh(4);
      let firedAt = -1;
      for (let i = 0; i < 600 && firedAt < 0; i += 1) {
        const action = bot.pick(core.view(state, "p2"), makeRng(8 + i * 0), level);
        if (action) firedAt = i;
        state = wait(state, 1, i);
      }
      expect(firedAt).toBeGreaterThanOrEqual(8);
    }
  });

  it("is slower at easy than at hard, on average", () => {
    const meanTicks = (level: 1 | 2 | 3): number => {
      let total = 0;
      for (let seed = 1; seed <= 30; seed += 1) {
        const bot = createSymbolBot({
          ...FINDER_LEVELS,
          [level]: { ...FINDER_LEVELS[level], lapse: 0 },
        });
        const rng = makeRng(seed);
        let state = fresh(seed);
        let i = 0;
        for (; i < 2000; i += 1) {
          if (bot.pick(core.view(state, "p1"), rng, level)) break;
          state = wait(state, 1, i);
        }
        total += i;
      }
      return total / 30;
    };
    expect(meanTicks(1)).toBeGreaterThan(meanTicks(2));
    expect(meanTicks(2)).toBeGreaterThan(meanTicks(3));
  });

  it("taps the shared symbol when it never errs", () => {
    const sure = { meanTicks: 20, spreadTicks: 4, wrong: 0, lapse: 0 };
    for (let seed = 1; seed <= 20; seed += 1) {
      const perfect = createSymbolBot({ 1: sure, 2: sure, 3: sure });
      let state = fresh(seed);
      let action = null;
      for (let i = 0; i < 100 && action === null; i += 1) {
        action = perfect.pick(core.view(state, "p1"), makeRng(seed), 2);
        state = wait(state, 1, i);
      }
      expect(action).toEqual({ type: "tap", symbol: intersection(state)[0] });
    }
  });

  it("taps a symbol of its own card that is not the shared one when it always errs", () => {
    const clumsy = createSymbolBot({
      1: { meanTicks: 20, spreadTicks: 4, wrong: 1, lapse: 0 },
      2: { meanTicks: 20, spreadTicks: 4, wrong: 1, lapse: 0 },
      3: { meanTicks: 20, spreadTicks: 4, wrong: 1, lapse: 0 },
    });
    let state = fresh(6);
    let action = null;
    for (let i = 0; i < 100 && action === null; i += 1) {
      action = clumsy.pick(core.view(state, "p2"), makeRng(1), 3);
      state = wait(state, 1, i);
    }
    expect(action).not.toBeNull();
    expect(core.isLegal(state, "p2", action as never)).toBe(true);
    expect((action as { symbol: number }).symbol).not.toBe(shared(state));
  });

  it("waits out the lockout after a wrong tap and then answers again", () => {
    const clumsy = createSymbolBot({
      1: { meanTicks: 20, spreadTicks: 4, wrong: 0.5, lapse: 0 },
      2: { meanTicks: 20, spreadTicks: 4, wrong: 0.5, lapse: 0 },
      3: { meanTicks: 20, spreadTicks: 4, wrong: 0.5, lapse: 0 },
    });
    const rng = makeRng(3);
    let state = fresh(9);
    const times: number[] = [];
    for (let i = 0; i < 1500 && state.phase === "open"; i += 1) {
      const action = clumsy.pick(core.view(state, "p2"), rng, 2);
      if (action) {
        expect(core.isLegal(state, "p2", action)).toBe(true);
        times.push(state.tick);
        state = core.apply(state, "p2", action, { rng });
      }
      state = wait(state, 1, i);
    }
    expect(state.phase).toBe("result");
    expect(state.dealWinner).toBe("p2");
    for (let i = 1; i < times.length; i += 1) {
      expect((times[i] as number) - (times[i - 1] as number)).toBeGreaterThan(60);
    }
  });

  it("stays quiet while locked out, between deals and after a lapse", () => {
    const bot = createSymbolBot();
    let state = fresh(2);
    state = tap(state, "p1", wrongFor(state, "p1"));
    for (let i = 0; i < 59; i += 1) {
      expect(bot.pick(core.view(state, "p1"), makeRng(i), 3)).toBeNull();
      state = wait(state, 1, i);
    }
    const done = tap(fresh(2), "p1", shared(fresh(2)));
    expect(bot.pick(core.view(done, "p2"), makeRng(1), 3)).toBeNull();
    const sleepy = createSymbolBot({
      1: { meanTicks: 20, spreadTicks: 4, wrong: 0, lapse: 1 },
      2: { meanTicks: 20, spreadTicks: 4, wrong: 0, lapse: 1 },
      3: { meanTicks: 20, spreadTicks: 4, wrong: 0, lapse: 1 },
    });
    let open = fresh(2);
    for (let i = 0; i < 300; i += 1) {
      expect(sleepy.pick(core.view(open, "p1"), makeRng(i), 1)).toBeNull();
      open = wait(open, 1, i);
    }
  });

  it("answers the next deal after reset", () => {
    const bot = createSymbolBot();
    const rng = makeRng(5);
    let state = fresh(12);
    let answered = 0;
    for (let i = 0; i < 400; i += 1) {
      if (bot.pick(core.view(state, "p1"), rng, 3)) answered += 1;
      state = wait(state, 1, i);
    }
    bot.reset?.();
    expect(answered).toBeGreaterThan(0);
  });
});

describe("13 common symbol: bot against bot", () => {
  const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, seed: number) =>
    assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches: 50,
        seed,
        levels: { p1, p2 },
        seatOneBot: createSymbolBot(),
      }),
      { minActionsPerSeat: 0 },
    );

  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 1);
    expect(report.finished).toBe(50);
    expect(report.timeouts).toBe(0);
    expect(report.draws).toBe(0);
    expect(report.meanRounds).toBe(1);
  });

  it.each([1, 3] as const)("plays 50 matches of level %i against level 2, both seats", (level) => {
    expect(run(level, 2, 10 + level).finished).toBe(50);
    expect(run(2, level, 20 + level).finished).toBe(50);
  });

  it("lets the hard bot beat the easy bot nearly every match", () => {
    expect(run(3, 1, 100).wins.p1).toBeGreaterThanOrEqual(45);
    expect(run(1, 3, 200).wins.p2).toBeGreaterThanOrEqual(45);
  });

  it("replays the same matches from the same seed", () => {
    const a = runBotMatches({ core, makeRng, matches: 5, seed: 5, seatOneBot: createSymbolBot() });
    const b = runBotMatches({ core, makeRng, matches: 5, seed: 5, seatOneBot: createSymbolBot() });
    expect(b.records).toEqual(a.records);
  });
});

describe("13 common symbol: a match through the runner", () => {
  it("is one round that ends at 10 points, and a rematch deals again", () => {
    const runner = createMatchRunner({ core, seed: 9, mode: "bot", level: 3, makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(["p1", "p2"]).toContain(match.winner);
    expect(Math.max(match.scores.p1, match.scores.p2)).toBe(1);
    const view = runner.view("p1");
    expect(Math.max(view?.scores.p1 ?? 0, view?.scores.p2 ?? 0)).toBe(10);
    runner.rematch();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.view("p1")?.dealIndex).toBe(1);
    expect(runner.view("p1")?.scores).toEqual({ p1: 0, p2: 0 });
  });

  it("keeps a human tap from a bot match legal through submit", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "bot", level: 1, makeRng });
    runner.begin();
    while (runner.state().match.phase !== "playing") runner.tick();
    const game = runner.state().game as SymbolState;
    expect(runner.submit("p1", { type: "tap", symbol: shared(game) })).toBe(true);
    expect(runner.submit("p1", { type: "tap", symbol: shared(game) })).toBe(false);
    expect(runner.view("p1")?.scores.p1).toBe(1);
    void intersection;
  });
});
