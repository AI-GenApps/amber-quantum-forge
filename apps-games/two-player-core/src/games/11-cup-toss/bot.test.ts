import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { CUP_ERROR, CUP_THINK_TICKS, createCupBot, cupAppeal, ERROR_SPREAD } from "./bot";
import { clearOne, fresh, makeRng, missOne, play, wait, withCups } from "./helpers.testkit";
import { core } from "./index";
import { startCups } from "./layout";
import { landingPoint, swipeToLand } from "./toss";
import type { CupState } from "./types";

const aged = (state: CupState, ticks: number) => wait(state, ticks);

describe("cup toss: bot", () => {
  it("does nothing before its think time and when it is not its turn", () => {
    const bot = createCupBot();
    for (const level of BOT_LEVELS) {
      const early = aged(fresh(), CUP_THINK_TICKS[level] - 1);
      expect(bot.pick(core.view(early, "p1"), makeRng(1), level)).toBeNull();
      expect(bot.pick(core.view(early, "p2"), makeRng(1), level)).toBeNull();
      const ready = aged(fresh(), CUP_THINK_TICKS[level]);
      expect(bot.pick(core.view(ready, "p1"), makeRng(1), level)).not.toBeNull();
    }
  });

  it("thinks 1.2, 0.8 and 0.5 seconds", () => {
    expect([1, 2, 3].map((l) => CUP_THINK_TICKS[l as 1 | 2 | 3] / 60)).toEqual([1.2, 0.8, 0.5]);
  });

  it("returns only legal swipes at all three levels, over many states and seeds", () => {
    for (const level of BOT_LEVELS) {
      const bot = createCupBot();
      for (let seed = 1; seed <= 60; seed += 1) {
        const rng = makeRng(seed);
        let state = aged(fresh(seed), CUP_THINK_TICKS[level]);
        for (let ball = 0; ball < 6 && core.outcome(state) === null; ball += 1) {
          const seat = state.turn;
          const action = bot.pick(core.view(state, seat), rng, level);
          expect(action).not.toBeNull();
          if (action === null) continue;
          expect(core.isLegal(state, seat, action)).toBe(true);
          state = aged(play(state, seat, action, seed + ball), 72 + CUP_THINK_TICKS[level]);
        }
      }
    }
  });

  it("aims within the level's error of a standing cup", () => {
    for (const level of BOT_LEVELS) {
      const bot = createCupBot();
      const spread = CUP_ERROR[level];
      const state = aged(fresh(), CUP_THINK_TICKS[level]);
      let near = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        bot.reset?.();
        const action = bot.pick(core.view(state, "p1"), makeRng(seed), level);
        if (action === null) continue;
        const point = landingPoint(action);
        const gap = Math.min(...state.cups.p1.map((c) => Math.hypot(c.x - point.x, c.y - point.y)));
        if (gap <= Math.hypot(spread.side, spread.depth) * ERROR_SPREAD * 1.5) near += 1;
      }
      expect(near).toBeGreaterThanOrEqual(30);
    }
  });

  it("prefers the front, isolated cup when it plays the best cup", () => {
    const cups = startCups();
    const front = cups.find((c) => c.y === 62);
    const back = cups.find((c) => c.y === 34 && c.x === 50);
    expect(cupAppeal(front ?? cups[0] ?? { id: 0, x: 50, y: 62 }, cups)).toBeGreaterThan(
      cupAppeal(back ?? cups[0] ?? { id: 0, x: 50, y: 62 }, cups),
    );
    const lone = [{ id: 7, x: 50, y: 40 }];
    expect(cupAppeal(lone[0] ?? cups[0] ?? { id: 0, x: 50, y: 62 }, lone)).toBeGreaterThan(0);
    const bot = createCupBot();
    const state = aged(fresh(), CUP_THINK_TICKS[3]);
    const action = bot.pick(core.view(state, "p1"), makeRng(3), 3);
    expect(Math.abs(landingPoint(action ?? swipeToLand({ x: 0, y: 0 })).y - 62)).toBeLessThan(6);
  });

  it("the hard bot corrects its second ball from the mark of its first", () => {
    const state = aged(fresh(), CUP_THINK_TICKS[1]);
    const view = core.view(state, "p1");
    const bot = createCupBot();
    const first = bot.pick(view, makeRng(2), 3);
    const aim = landingPoint(first ?? swipeToLand({ x: 50, y: 62 }));
    // the first ball landed 3 units to the right of where it was meant to
    const second = {
      ...view,
      ballsLeft: 1,
      last: { seat: "p1" as const, kind: "table" as const, x: aim.x + 3, y: aim.y, cup: null },
    };
    const again = bot.pick(second, makeRng(2), 3);
    const nudged = landingPoint(again ?? swipeToLand({ x: 0, y: 0 }));
    expect(nudged.x).toBeLessThan(aim.x + 2);
    // a lost ball gives no mark to read
    const lost = { ...second, last: { ...second.last, kind: "lost" as const } };
    expect(bot.pick(lost, makeRng(2), 3)).not.toBeNull();
    // the easy bot keeps its lean and does not read the mark
    expect(createCupBot().pick(second, makeRng(2), 1)).not.toBeNull();
  });

  it("keeps its cup choice legal when one cup is left and starts afresh after a reset", () => {
    const bot = createCupBot();
    const state = aged(withCups(fresh(), "p1", [{ id: 0, x: 50, y: 40 }]), 80);
    const action = bot.pick(core.view(state, "p1"), makeRng(4), 2);
    expect(action && core.isLegal(state, "p1", action)).toBe(true);
    bot.reset?.();
    expect(bot.pick(core.view(state, "p1"), makeRng(4), 2)).toEqual(action);
  });

  it("plays a full bot match through the runner without a refused action", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 3, mode: "bot", level, makeRng });
      runner.begin();
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 200_000) {
        const game = runner.state().game;
        if (
          game &&
          runner.state().match.phase === "playing" &&
          game.turn === "p1" &&
          game.phase === "aim"
        ) {
          runner.submit("p1", swipeToLand({ x: 50, y: 62 }));
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });

  it("clears and misses are only helpers here: sanity of the fixtures", () => {
    expect(clearOne(fresh()).cups.p1).toHaveLength(5);
    expect(missOne(fresh()).cups.p1).toHaveLength(6);
  });
});
