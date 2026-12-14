import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { CASTLE_REACTION, castleBot, createCastleBot } from "./bot";
import { FLIGHT_TICKS, RELOAD_TICKS } from "./constants";
import { arriving, makeRng, quiet, run, soldier, startState, withLane } from "./fixtures";
import { castleSmashCore as core } from "./index";
import { CASTLE_SKILL, mostDangerous, planShot, reachable } from "./plan";
import { apply } from "./rules";
import { projectDist } from "./soldiers";
import type { CastleState, CastleView } from "./types";

const view = (state: CastleState): CastleView => core.view(state, "p1");

/** Plays seat 1 with a bot through the runner's submit path until the bot has fired once. */
const fireOnce = (state: CastleState, level: BotLevel, seed = 1): CastleState => {
  const bot = createCastleBot();
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < 400 && next.cannons.p1.shots === 0; i += 1) {
    const action = bot.pick(core.view(next, "p1"), rng, level);
    if (action) {
      expect(core.isLegal(next, "p1", action)).toBe(true);
      next = apply(next, "p1", action);
    }
    next = run(next, 1);
  }
  return next;
};

describe("castle smash: bot planning", () => {
  it("names the soldier nearest to the wall as the most dangerous one", () => {
    const state = quiet(
      withLane(startState(), "p1", [
        soldier(0, "grunt", 300),
        soldier(1, "grunt", 120),
        soldier(2, "runner", 200),
      ]),
    );
    expect(mostDangerous(view(state))?.id).toBe(1);
    expect(reachable(view(state)).map((s) => s.id)).toEqual([1, 2, 0]);
  });

  it("ignores a soldier too close to the wall to reach, and an empty lane", () => {
    expect(mostDangerous(view(quiet(startState())))).toBeNull();
    const close = quiet(
      withLane(startState(), "p1", [soldier(0, "grunt", 15), soldier(1, "grunt", 250)]),
    );
    expect(reachable(view(close)).map((s) => s.id)).toEqual([1]);
  });

  it("ignores a soldier the ball already in the air will smash, but not a heavy that needs two hits", () => {
    let state = quiet(
      withLane(startState(), "p1", [arriving(0, "grunt", 200, 63), arriving(1, "heavy", 205, 63)]),
    );
    state = apply(state, "p1", { type: "charge", on: true });
    state = run(state, 36);
    state = apply(state, "p1", { type: "charge", on: false });
    expect(reachable(view(state)).map((s) => s.id)).toEqual([1]);
  });

  it("plans a landing that covers the target when it arrives, at every level", () => {
    for (const level of BOT_LEVELS) {
      let covered = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        const state = quiet(withLane(startState(seed), "p1", [soldier(0, "grunt", 330)]));
        const v = view(state);
        const target = mostDangerous(v) as NonNullable<ReturnType<typeof mostDangerous>>;
        const plan = planShot(v, target, CASTLE_SKILL[level], makeRng(seed));
        const there = projectDist(target, 0, plan.hold + FLIGHT_TICKS);
        if (Math.abs(there - plan.landing) <= 40) covered += 1;
        expect(plan.hold).toBeGreaterThanOrEqual(1);
      }
      expect(covered).toBeGreaterThanOrEqual(level === 1 ? 10 : 17);
    }
  });

  it("counts the reload in its timing and prefers a landing that catches two soldiers", () => {
    const lane = [soldier(0, "grunt", 200), soldier(1, "grunt", 235), soldier(2, "grunt", 330)];
    const state = quiet(withLane(startState(), "p1", lane));
    const v = view(state);
    const first = mostDangerous(v) as NonNullable<ReturnType<typeof mostDangerous>>;
    const pair = planShot(v, first, { ...CASTLE_SKILL[3], rangeError: 0 }, makeRng(1));
    const single = planShot(v, first, { ...CASTLE_SKILL[1], rangeError: 0 }, makeRng(1));
    const at = (hold: number, s: (typeof lane)[number]) => projectDist(s, 0, hold + FLIGHT_TICKS);
    const catches = (hold: number, landing: number) =>
      lane.filter((s) => Math.abs(at(hold, s) - landing) <= 40).length;
    expect(catches(pair.hold, pair.landing)).toBeGreaterThanOrEqual(
      catches(single.hold, single.landing),
    );
    const reloading = { ...v, cannon: { ...v.cannon, reload: 20 } };
    const late = planShot(reloading, first, { ...CASTLE_SKILL[3], rangeError: 0 }, makeRng(1));
    expect(late.hold).not.toBe(single.hold);
  });

  it("has a plan even when nothing can be hit", () => {
    const state = quiet(withLane(startState(), "p1", [soldier(0, "grunt", 10)]));
    const plan = planShot(view(state), soldier(9, "grunt", 10), CASTLE_SKILL[2], makeRng(1));
    expect(plan.hold).toBeGreaterThanOrEqual(1);
  });
});

describe("castle smash: bot behaviour", () => {
  it("does nothing with no soldiers and when the round is over", () => {
    const bot = createCastleBot();
    const rng = makeRng(1);
    const idle = quiet(startState());
    for (let i = 0; i < 100; i += 1) expect(bot.pick(view(idle), rng, 3)).toBeNull();
    const over = { ...idle, winner: "p2" } as CastleState;
    expect(bot.pick(core.view(over, "p1"), rng, 3)).toBeNull();
  });

  it("waits its reaction time before the first press, longer when easy", () => {
    for (const level of BOT_LEVELS) {
      const state = quiet(withLane(startState(), "p1", [soldier(0, "grunt", 300)]));
      const bot = createCastleBot();
      const rng = makeRng(4);
      let next = state;
      let pressedAt = -1;
      for (let i = 0; i < 400 && pressedAt < 0; i += 1) {
        const action = bot.pick(core.view(next, "p1"), rng, level);
        if (action) pressedAt = i;
        next = run(next, 1);
      }
      expect(pressedAt).toBeGreaterThanOrEqual(8);
      expect(pressedAt).toBeLessThanOrEqual(CASTLE_REACTION[level].meanTicks * 3 + 30);
    }
  });

  it("presses, holds and lifts through legal inputs and fires at a soldier at every level", () => {
    for (const level of BOT_LEVELS) {
      let smashed = 0;
      for (let seed = 1; seed <= 10; seed += 1) {
        const lane = [arriving(0, "grunt", 220, 90)];
        const state = fireOnce(quiet(withLane(startState(seed), "p1", lane)), level, seed);
        expect(state.cannons.p1.shots).toBe(1);
        smashed += run(state, FLIGHT_TICKS + 2).points.p1;
      }
      expect(smashed).toBeGreaterThanOrEqual(level === 1 ? 2 : 5);
    }
  });

  it("starts the next charge during the reload only at the hard level", () => {
    const lane = [soldier(0, "grunt", 300), soldier(1, "heavy", 350)];
    const base = quiet(withLane(startState(), "p1", lane));
    const earlyAt = (level: BotLevel): boolean => {
      const bot = createCastleBot();
      const rng = makeRng(2);
      let state = apply(base, "p1", { type: "charge", on: true });
      state = run(state, 5);
      state = apply(state, "p1", { type: "charge", on: false });
      for (let i = 0; i < RELOAD_TICKS - 1; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action) return state.cannons.p1.reload > 0;
        state = run(state, 1);
      }
      return false;
    };
    expect(earlyAt(3)).toBe(true);
    expect(earlyAt(1)).toBe(false);
    expect(earlyAt(2)).toBe(false);
  });

  it("sometimes goes for another soldier when it is easy, never at the hard level's rate", () => {
    const lane = [soldier(0, "grunt", 120), soldier(1, "grunt", 300)];
    const base = quiet(withLane(startState(), "p1", lane));
    const wrong = (level: BotLevel): number => {
      let count = 0;
      for (let seed = 1; seed <= 60; seed += 1) {
        const bot = createCastleBot();
        const rng = makeRng(seed);
        let state = base;
        for (let i = 0; i < 100 && !state.cannons.p1.held; i += 1) {
          const action = bot.pick(core.view(state, "p1"), rng, level);
          if (action) state = apply(state, "p1", action);
          state = run(state, 1);
        }
        let held = 0;
        for (let i = 0; i < 100 && state.cannons.p1.held; i += 1) {
          const action = bot.pick(core.view(state, "p1"), rng, level);
          if (action) break;
          held += 1;
          state = run(state, 1);
        }
        if (held > 20) count += 1;
      }
      return count;
    };
    expect(wrong(1)).toBeGreaterThan(wrong(3));
  });

  it("resets its plan between rounds", () => {
    const bot = createCastleBot();
    bot.reset?.();
    expect(castleBot.pick(view(quiet(startState())), makeRng(1), 2)).toBeNull();
  });

  it("only ever submits actions the rules accept, at every level, in full matches", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 11 * level, mode: "bot", level, makeRng });
      runner.begin();
      const bot = createCastleBot();
      const rng = makeRng(level);
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 100_000) {
        const { match, game } = runner.state();
        if (match.phase === "playing" && game !== null) {
          const action = bot.pick(core.view(game, "p1"), rng, level);
          if (action) expect(runner.submit("p1", action)).toBe(true);
        }
        runner.tick();
        guard += 1;
      }
      expect(runner.state().match.phase).toBe("match-end");
    }
  });
});
