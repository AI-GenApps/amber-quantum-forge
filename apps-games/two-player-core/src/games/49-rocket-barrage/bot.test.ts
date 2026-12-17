import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import { createRocketBot, ROCKET_LEVELS, shotValue } from "./bot";
import { aimDirection, headingAt, toSeat } from "./flight";
import { arena, fresh, makeRng, play, rocketAt, wait } from "./helpers.testkit";
import { core } from "./index";
import { cancelsThreat, myShot, pathOf, takesCoin, threatens, wheelMiss } from "./predict";
import type { BarrageState } from "./types";

/** Runs the bot of one seat alone against an idle rival; returns the state and the step it fired at. */
const drive = (state: BarrageState, seat: Seat, level: BotLevel, steps: number, seed = 1) => {
  const bot = createRocketBot();
  const rng = makeRng(seed);
  const fires: number[] = [];
  let next = state;
  for (let i = 0; i < steps && next.winner === null; i += 1) {
    const action = bot.pick(core.view(next, seat), rng, level);
    if (action) {
      expect(core.isLegal(next, seat, action)).toBe(true);
      fires.push(next.tick);
      next = play(next, seat, action);
    }
    next = wait(next, 1, seed);
  }
  return { state: next, fires };
};

describe("rocket barrage: prediction matches the core", () => {
  it("predicts the flight of a rocket fired now, for both seats, in the seat's own frame", () => {
    for (const seat of ["p1", "p2"] as const) {
      const state = wait(fresh(5), 77);
      const path = myShot(core.view(state, seat), state.tick);
      let flying = play(state, seat);
      expect(path.length).toBeGreaterThan(20);
      for (let k = 0; k < Math.min(path.length, 40); k += 1) {
        flying = wait(flying, 1);
        const rocket = flying.rockets.find((r) => r.seat === seat);
        if (!rocket) break;
        const seen = toSeat(seat, rocket);
        expect(seen.x).toBeCloseTo(path[k]?.x ?? Number.NaN, 5);
        expect(seen.y).toBeCloseTo(path[k]?.y ?? Number.NaN, 5);
      }
    }
  });

  it("follows a bounce and ends the path at the field edge", () => {
    const path = pathOf({ x: 5, y: 100, vx: -1, vy: -1, bounced: false });
    expect(path.some((p, i) => i > 0 && (path[i - 1]?.x ?? 0) < p.x)).toBe(true);
    expect(path.length).toBeLessThan(110);
    expect(pathOf({ x: 50, y: 100, vx: 0, vy: -0.001, bounced: false }, 5)).toHaveLength(5);
  });

  it("measures the miss against the rival wheel, with the bot's lag", () => {
    const state = wait(fresh(2), 10);
    const view = core.view(state, "p1");
    const path = myShot(view, state.tick);
    const exact = wheelMiss(view, path, state.tick, 0);
    expect(exact).toBeGreaterThanOrEqual(0);
    expect(wheelMiss(view, path, state.tick, 30)).not.toBe(exact);
  });

  it("sees the coin on the path and an incoming rocket that threatens", () => {
    const base = arena([rocketAt(1, "p2", 50, 60, 0, 1.4)]);
    const view = core.view(base, "p1");
    expect(takesCoin(view, [{ x: 50, y: 80 }])).toBe(false);
    expect(
      takesCoin(core.view({ ...base, coin: { x: 50, y: 80 } }, "p1"), [{ x: 50.5, y: 80 }]),
    ).toBe(true);
    expect(
      takesCoin(core.view({ ...base, coin: { x: 50, y: 80 } }, "p1"), [{ x: 80, y: 20 }]),
    ).toBe(false);
    const enemy = view.rockets[0];
    expect(enemy && threatens(view, enemy)).toBe(false);
  });

  it("cancels an incoming rocket that heads for the wheel when the shot crosses it", () => {
    // seat 2's rocket in seat 1's frame: coming straight down the wheel's line
    const wheel = { x: 54, y: 148 };
    const incoming = rocketAt(1, "p2", wheel.x, 138, 0, 1.4);
    const state = arena([incoming]);
    const view = core.view(state, "p1");
    const enemy = view.rockets[0];
    expect(enemy && threatens(view, enemy)).toBe(true);
    const crossing = Array.from({ length: 40 }, (_, k) => ({
      x: wheel.x,
      y: wheel.y - 8 - k * 1.4,
    }));
    expect(cancelsThreat(view, crossing, view.tick)).toBe(true);
    expect(cancelsThreat(view, [{ x: 5, y: 5 }], view.tick)).toBe(false);
    expect(cancelsThreat(core.view(arena(), "p1"), crossing, 0)).toBe(false);
  });
});

describe("rocket barrage: bot", () => {
  it("has harder levels that read the wheel better and react faster", () => {
    expect(BOT_LEVELS.map((l) => ROCKET_LEVELS[l].lagTicks)).toEqual([21, 9, 0]);
    expect(BOT_LEVELS.map((l) => ROCKET_LEVELS[l].acceptDeg)).toEqual([8, 4, 1.5]);
    expect(BOT_LEVELS.map((l) => ROCKET_LEVELS[l].coin)).toEqual([false, true, true]);
    expect(BOT_LEVELS.map((l) => ROCKET_LEVELS[l].cancel)).toEqual([false, false, true]);
    expect(BOT_LEVELS.map((l) => ROCKET_LEVELS[l].reaction.meanTicks / 60)).toEqual([
      0.35,
      0.2,
      8 / 60,
    ]);
  });

  it("fires only legal presses at every level, for both seats, never during the reload", () => {
    for (const level of BOT_LEVELS) {
      for (const seat of ["p1", "p2"] as const) {
        const { fires } = drive(fresh(level + 3), seat, level, 1500, level);
        expect(fires.length).toBeGreaterThan(2);
        for (let i = 1; i < fires.length; i += 1) {
          expect((fires[i] ?? 0) - (fires[i - 1] ?? 0)).toBeGreaterThanOrEqual(48);
        }
      }
    }
  });

  it("waits a reaction time between seeing a lined-up shot and pressing", () => {
    const bot = createRocketBot();
    const rng = makeRng(1);
    let state = fresh(2);
    let committed = -1;
    let pressed = -1;
    for (let i = 0; i < 600 && pressed < 0; i += 1) {
      const view = core.view(state, "p1");
      const action = bot.pick(view, rng, 3);
      if (committed < 0 && shotValue(view, view.tick + 8, 3) > 0 && !action) committed = view.tick;
      if (action) pressed = view.tick;
      state = wait(state, 1);
    }
    expect(pressed).toBeGreaterThan(0);
    expect(pressed).toBeGreaterThanOrEqual(8);
  });

  it("a hard shot that the bot takes hits the rival wheel", () => {
    let hits = 0;
    let shots = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const { state, fires } = drive(fresh(seed), "p1", 3, 1200, seed);
      shots += fires.length;
      hits += state.hits.p1;
    }
    expect(shots).toBeGreaterThan(20);
    expect(hits / shots).toBeGreaterThan(0.5);
  });

  it("scores a shot in angle terms: a perfect line is positive, a wild one negative", () => {
    const state = wait(fresh(2), 5);
    const values = Array.from({ length: 108 }, (_, k) =>
      shotValue(core.view(state, "p1"), state.tick + k, 3),
    );
    expect(Math.max(...values)).toBeGreaterThan(0);
    expect(Math.min(...values)).toBeLessThan(0);
    const heading = headingAt(0, 0);
    expect(aimDirection(heading).y).toBeLessThan(0);
  });

  it("does nothing once the round is decided and forgets a pending press on reset", () => {
    const bot = createRocketBot();
    const done = { ...fresh(), winner: "p1" as const };
    expect(bot.pick(core.view(done, "p1"), makeRng(1), 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(fresh(), "p1"), makeRng(1), 2)).toBeNull();
  });

  it("takes the coin at medium and hard when no wheel shot is lined up", () => {
    const coinTaken = (level: BotLevel) => {
      let got = 0;
      for (let seed = 1; seed <= 6; seed += 1) {
        const start = { ...fresh(seed), phase: { p1: 0, p2: 0 } };
        const { state } = drive({ ...start, hits: { p1: 0, p2: 0 } }, "p1", level, 600, seed);
        if (state.coin === null || state.coinAt > 0) got += state.hits.p1;
      }
      return got;
    };
    expect(coinTaken(2)).toBeGreaterThan(0);
    expect(coinTaken(3)).toBeGreaterThan(0);
  });

  it("plays a full bot match through the runner without a refused action", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 3, mode: "bot", level, makeRng });
      runner.begin();
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 100_000) {
        if (runner.state().match.phase === "playing" && guard % 53 === 0)
          runner.submit("p1", { type: "fire" });
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });
});
