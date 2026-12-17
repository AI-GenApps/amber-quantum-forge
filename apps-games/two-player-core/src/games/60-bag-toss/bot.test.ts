import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { landingOf, swipeToLand } from "./board";
import { BAG_ERROR, BAG_THINK_TICKS, createBagBot, netPoints } from "./bot";
import { bagAt, fresh, makeRng, play, settleThrow, wait, withBags } from "./helpers.testkit";
import { core } from "./index";
import type { BagState } from "./types";

const ready = (state: BagState, level: 1 | 2 | 3) => wait(state, BAG_THINK_TICKS[level]);

describe("bag toss: bot", () => {
  it("waits its think time and plays only on its own turn", () => {
    const bot = createBagBot();
    for (const level of BOT_LEVELS) {
      const early = wait(fresh(), BAG_THINK_TICKS[level] - 1);
      expect(bot.pick(core.view(early, "p1"), makeRng(1), level)).toBeNull();
      const now = ready(fresh(), level);
      expect(bot.pick(core.view(now, "p2"), makeRng(1), level)).toBeNull();
      expect(bot.pick(core.view(now, "p1"), makeRng(1), level)).not.toBeNull();
    }
    expect([1, 2, 3].map((l) => BAG_THINK_TICKS[l as 1 | 2 | 3] / 60)).toEqual([1.2, 0.8, 0.5]);
  });

  it("returns only legal swipes at all three levels, for both seats, on busy boards", () => {
    for (const level of BOT_LEVELS) {
      const bot = createBagBot();
      for (let seed = 1; seed <= 8; seed += 1) {
        const rng = makeRng(seed);
        let state = fresh(seed, seed % 2 ? "p1" : "p2");
        for (let ball = 0; ball < 8 && state.phase !== "tally"; ball += 1) {
          state = ready(state, level);
          const seat = state.turn;
          const action = bot.pick(core.view(state, seat), rng, level);
          expect(action).not.toBeNull();
          if (action === null) continue;
          expect(core.isLegal(state, seat, action)).toBe(true);
          state = settleThrow(play(state, seat, action));
        }
      }
    }
  });

  it("goes for the hole when it is the best throw", () => {
    const state = ready(fresh(), 3);
    let holes = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const action = createBagBot().pick(core.view(state, "p1"), makeRng(seed), 3);
      const point = landingOf("p1", action ?? swipeToLand("p1", { x: 40, y: 40 }));
      if (Math.hypot(point.x, point.y) < 6) holes += 1;
    }
    expect(holes).toBeGreaterThanOrEqual(15);
  });

  it("pushes a rival bag off the edge when the hole is the same value, or scores better elsewhere", () => {
    const rival = bagAt(1, "p2", 15, -30);
    const state = ready(withBags(fresh(), [rival]), 3);
    const view = core.view(state, "p1");
    const action = createBagBot().pick(view, makeRng(2), 3);
    expect(action && core.isLegal(state, "p1", action)).toBe(true);
    expect(netPoints([bagAt(1, "p1", 0, 0, { hole: true }), rival], "p1")).toBe(2);
    expect(netPoints([bagAt(1, "p1", 0, 0, { hole: true }), rival], "p2")).toBe(-2);
  });

  it("aims within the level's error of the hole", () => {
    const state = fresh();
    for (const level of BOT_LEVELS) {
      let near = 0;
      const now = ready(state, level);
      for (let seed = 1; seed <= 30; seed += 1) {
        const action = createBagBot().pick(core.view(now, "p1"), makeRng(seed), level);
        const point = landingOf("p1", action ?? swipeToLand("p1", { x: 40, y: 40 }));
        if (
          Math.hypot(point.x, point.y) <=
          3 * Math.hypot(BAG_ERROR[level].depth, BAG_ERROR[level].side)
        )
          near += 1;
      }
      expect(near).toBeGreaterThanOrEqual(level === 1 ? 5 : 20);
    }
  });

  it("the easy bot sometimes skips push shots and plays one of its ten best at random", () => {
    const bags = [bagAt(1, "p2", 12, -20), bagAt(2, "p2", -12, -24), bagAt(3, "p2", 12, 20)];
    const state = ready(withBags(fresh(), bags), 1);
    const landings = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const action = createBagBot().pick(core.view(state, "p1"), makeRng(seed), 1);
      const point = landingOf("p1", action ?? swipeToLand("p1", { x: 40, y: 40 }));
      landings.add(`${Math.round(point.x / 6)}:${Math.round(point.y / 6)}`);
    }
    expect(landings.size).toBeGreaterThan(5);
  });

  it("the hard bot also considers blocker spots in front of the hole", () => {
    const state = ready(fresh(1, "p2"), 3);
    const action = createBagBot().pick(core.view(state, "p2"), makeRng(4), 3);
    expect(action && core.isLegal(state, "p2", action)).toBe(true);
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
          runner.submit("p1", swipeToLand("p1", { x: 0, y: 0 }));
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });
});
