import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { allCandidates, bambooBot, blurThrow, createBambooBot, scoreThrow } from "./bot";
import { BAMBOO_THINK_TICKS, FIELD_W } from "./constants";
import { makeRng, rowOf, run, startState, swipe } from "./fixtures";
import { headingOf, swipeFor, throwAgainst } from "./flight";
import { bambooSliceCore as core } from "./index";
import { fullRow } from "./rules";
import type { BambooView } from "./types";

const viewAt = (state = startState(), seat: "p1" | "p2" = "p1"): BambooView =>
  core.view(run(state, 200), seat);

describe("44 Bamboo Slice bot", () => {
  it("scores more canes higher, a neighbouring pair higher still", () => {
    const row = fullRow();
    const straightCut = { heading: 0, spin: 0 };
    const out = { heading: 0.61, spin: 0 };
    const pair = { heading: 0.1, spin: 0 };
    expect(throwAgainst(row, pair.heading, pair.spin).cut).toHaveLength(2);
    expect(scoreThrow(row, pair, 2)).toBeGreaterThan(scoreThrow(row, straightCut, 2));
    expect(scoreThrow(row, straightCut, 2)).toBeGreaterThan(scoreThrow(row, out, 2));
    expect(scoreThrow(row, pair, 3)).toBeGreaterThan(scoreThrow(row, pair, 2));
  });

  it("has a grid of candidates inside the heading cone", () => {
    const grid = allCandidates();
    expect(grid.length).toBe(29 * 9);
    for (const c of grid) {
      expect(Math.abs(c.heading)).toBeLessThanOrEqual((35 * Math.PI) / 180 + 1e-9);
      expect(Math.abs(c.spin)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("blurs by its level error and stays inside the limits", () => {
    const rng = makeRng(3);
    for (const level of BOT_LEVELS) {
      for (let i = 0; i < 100; i += 1) {
        const out = blurThrow({ heading: 0.6, spin: 0.98 }, level, rng);
        expect(Math.abs(out.heading)).toBeLessThanOrEqual((35 * Math.PI) / 180 + 1e-9);
        expect(Math.abs(out.spin)).toBeLessThanOrEqual(1);
      }
    }
    const spread = (level: 1 | 2 | 3) => {
      const r = makeRng(5);
      let worst = 0;
      for (let i = 0; i < 300; i += 1) {
        worst = Math.max(worst, Math.abs(blurThrow({ heading: 0, spin: 0 }, level, r).heading));
      }
      return worst;
    };
    expect(spread(1)).toBeGreaterThan(spread(3));
  });

  it("waits while thinking and when it is not its turn", () => {
    const bot = createBambooBot();
    const fresh = core.view(startState(), "p1");
    for (const level of BOT_LEVELS) {
      expect(
        bot.pick({ ...fresh, stageAge: BAMBOO_THINK_TICKS[level] - 1 }, makeRng(1), level),
      ).toBeNull();
    }
    expect(bot.pick(core.view(startState(), "p2"), makeRng(1), 3)).toBeNull();
    const flying = core.view(swipe(startState(), "p1", swipeFor(0, 0)), "p1");
    expect(bot.pick({ ...flying, stageAge: 999 }, makeRng(1), 3)).toBeNull();
  });

  it.each(BOT_LEVELS)("level %i only sends swipes the rules accept", (level) => {
    const bot = createBambooBot();
    const rng = makeRng(level);
    for (let n = 0; n < 60; n += 1) {
      const state = run(startState(n + 1, n % 2 ? "p2" : "p1"), 120);
      const seat = state.turn;
      bot.reset?.();
      const action = bot.pick(core.view(state, seat), rng, level);
      expect(action).not.toBeNull();
      expect(core.isLegal(state, seat, action as never)).toBe(true);
      expect(
        Math.abs(headingOf((action as { dx: number }).dx, (action as { dy: number }).dy)),
      ).toBeLessThanOrEqual((35 * Math.PI) / 180 + 1e-9);
    }
  });

  it("keeps its plan for a throw and plans again for the next", () => {
    const bot = createBambooBot();
    const rng = makeRng(2);
    const v = viewAt();
    const first = bot.pick(v, rng, 2);
    expect(bot.pick(v, rng, 2)).toBe(first);
    expect(bot.pick({ ...v, throwNo: v.throwNo + 1 }, rng, 2)).not.toBe(first);
    bot.reset?.();
    expect(bot.pick(v, rng, 2)).not.toBe(first);
  });

  it("level 3 aims at the cut, level 2 does too", () => {
    const rng = makeRng(8);
    for (const level of [2, 3] as const) {
      let cuts = 0;
      for (let i = 0; i < 40; i += 1) {
        const bot = createBambooBot();
        const v = viewAt(startState(i + 1));
        const action = bot.pick(v, rng, level);
        const state = swipe(run(startState(i + 1), 200), "p1", action as never);
        cuts += state.flight?.cut.length ? 1 : 0;
      }
      expect(cuts).toBeGreaterThanOrEqual(level === 3 ? 38 : 34);
    }
  });

  it("level 3 only picks cuttable targets when only one cane stands", () => {
    const bot = createBambooBot();
    const state = { ...startState(), canes: { p1: fullRow(), p2: rowOf(2) } };
    const v = core.view(run(state, 200), "p1");
    const action = bot.pick(v, makeRng(4), 3);
    const thrown = swipe(run(state, 200), "p1", action as never);
    // Cane 2 of seat 2's row sits at index 4 of seat 1's target row.
    expect(thrown.flight?.cut).toEqual([4]);
  });

  it("level 3 avoids the place its last miss crossed", () => {
    const bot = createBambooBot();
    // Nothing is standing in reach of a straight throw: any throw misses, so it remembers the crossing.
    const missView: BambooView = {
      ...viewAt(),
      targets: rowOf(0),
      lastOwn: {
        byYou: true,
        lost: false,
        out: false,
        heading: 0,
        spin: 0,
        crossX: 50,
        cut: [],
        path: [],
      },
    };
    const action = bot.pick(missView, makeRng(1), 3);
    expect(action).not.toBeNull();
    const heading = headingOf((action as { dx: number }).dx, (action as { dy: number }).dy);
    const crossed = throwAgainst(fullRow(), heading, (action as { curve: number }).curve).crossX;
    expect(crossed).toBeLessThan(FIELD_W);
    // And with nothing standing at all, it still has a throw to make.
    const empty = bot.pick({ ...missView, throwNo: 9, targets: rowOf() }, makeRng(1), 3);
    expect(empty).not.toBeNull();
  });

  it("level 1 sometimes throws a random one of its ten best", () => {
    const rng = makeRng(11);
    const crosses = new Set<number>();
    for (let i = 0; i < 80; i += 1) {
      const bot = createBambooBot();
      const action = bot.pick(viewAt(), rng, 1);
      crosses.add(
        Math.round(headingOf((action as { dx: number }).dx, (action as { dy: number }).dy) * 20),
      );
    }
    expect(crosses.size).toBeGreaterThan(3);
  });

  it("plays a whole match through the runner as seat 2, only ever legally", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
      runner.begin();
      const player = createBambooBot();
      const rng = makeRng(level + 100);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 600_000) {
        const { game, match } = runner.state();
        if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
          const action = player.pick(core.view(game, "p1"), rng, level);
          if (action) expect(runner.submit("p1", action)).toBe(true);
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });

  it("the shared bot instance is the core's bot", () => {
    expect(core.bot).toBe(bambooBot);
  });
});
