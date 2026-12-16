import { describe, expect, it } from "vitest";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import { createTrackBot, DRIVING, TOO_FAST_EXTRA } from "./bot";
import { fresh, makeRng, throttle, wait, withCar } from "./helpers.testkit";
import { core } from "./index";
import type { TrackState } from "./types";

const LEVELS = [1, 2, 3] as const;
const context = (seed: number) => ({ rng: makeRng(seed) });

interface SoloRun {
  readonly ticks: number;
  readonly spins: number;
  readonly actions: { tick: number; on: boolean }[];
  readonly finished: boolean;
}

/** One bot drives seat 2 alone; every action is checked against the rules before it is applied. */
const solo = (level: 1 | 2 | 3, seed: number, limit = 4000): SoloRun => {
  const bot = createTrackBot();
  const rng = makeRng(seed);
  let state: TrackState = fresh(seed);
  let spins = 0;
  const actions: { tick: number; on: boolean }[] = [];
  while (state.winner === null && state.tick < limit) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      actions.push({ tick: state.tick, on: action.on });
      state = throttle(state, "p2", action.on);
    }
    state = core.step?.(state, context(seed)) ?? state;
    if (state.cars.p2.spin === 60) spins += 1;
  }
  return { ticks: state.tick, spins, actions, finished: state.winner === "p2" };
};

describe("17 track racers: bot", () => {
  it("is on the core, and does nothing at step 0 (it must react first)", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      const view = core.view(fresh(), "p2");
      expect(createTrackBot().pick(view, makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s drives a whole race with only legal actions", (level) => {
    const run = solo(level, 3);
    expect(run.finished).toBe(true);
    expect(run.actions.length).toBeGreaterThan(6);
    expect(run.ticks).toBeLessThan(2400);
  });

  it("never changes its finger faster than the 8-step floor of the reactor", () => {
    for (const level of LEVELS) {
      const { actions } = solo(level, 5);
      for (let i = 1; i < actions.length; i += 1) {
        const gap = (actions[i]?.tick ?? 0) - (actions[i - 1]?.tick ?? 0);
        expect(gap).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
      }
      expect(actions[0]?.tick).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
    }
  });

  it("is faster at higher levels and spins out more at the easy level", () => {
    const mean = (level: 1 | 2 | 3) => {
      const runs = [1, 2, 3, 4, 5, 6].map((seed) => solo(level, seed));
      return {
        ticks: runs.reduce((sum, r) => sum + r.ticks, 0) / runs.length,
        spins: runs.reduce((sum, r) => sum + r.spins, 0),
      };
    };
    const [easy, medium, hard] = [mean(1), mean(2), mean(3)];
    expect(easy.ticks).toBeGreaterThan(medium.ticks);
    expect(medium.ticks).toBeGreaterThanOrEqual(hard.ticks);
    expect(easy.spins).toBeGreaterThanOrEqual(hard.spins);
    expect(hard.spins).toBe(0);
  });

  it("lifts before a bend and presses again after it", () => {
    const { actions } = solo(3, 2);
    const offs = actions.filter((a) => !a.on).length;
    expect(offs).toBeGreaterThanOrEqual(3);
    expect(actions[0]?.on).toBe(true);
  });

  it("lifts when its heat meter is high, even inside a bend", () => {
    const bot = createTrackBot();
    const hot = withCar(fresh(), "p2", { s: 450, speed: 100, heat: 0.7, throttle: true });
    let action = null;
    for (let tick = 0; tick < 40 && action === null; tick += 1) {
      action = bot.pick({ ...core.view(hot, "p2"), tick }, makeRng(4), 3);
    }
    expect(action).toEqual({ type: "throttle", on: false });
  });

  it("waits after a spin-out at the easy level only", () => {
    const waitAfterSpin = (level: 1 | 2 | 3): number => {
      const bot = createTrackBot();
      const rng = makeRng(8);
      let state = withCar(fresh(), "p2", { spin: 20, throttle: false, s: 900 });
      let spinEnd = -1;
      for (let i = 0; i < 200; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action) state = throttle(state, "p2", action.on);
        state = wait(state, 1);
        if (spinEnd < 0 && state.cars.p2.spin === 0) spinEnd = state.tick;
        if (spinEnd >= 0 && state.cars.p2.throttle) return state.tick - spinEnd;
      }
      return -1;
    };
    expect(waitAfterSpin(1)).toBeGreaterThanOrEqual(DRIVING[1].spinDelay);
    expect(waitAfterSpin(3)).toBeLessThan(DRIVING[1].spinDelay);
  });

  it("sometimes enters a bend too fast at the easy level", () => {
    expect(TOO_FAST_EXTRA).toBe(20);
    expect(DRIVING[1].tooFast).toBeGreaterThan(DRIVING[3].tooFast);
    expect(DRIVING[1].liftError).toBeGreaterThan(DRIVING[3].liftError);
  });

  it("does nothing once the race is decided and starts afresh after reset", () => {
    const bot = createTrackBot();
    const done = wait(withCar(fresh(), "p1", { s: 4199.9, speed: 300, throttle: true }), 1);
    expect(bot.pick(core.view(done, "p2"), makeRng(1), 3)).toBeNull();
    const view = { ...core.view(fresh(), "p2"), tick: 500 };
    expect(bot.pick(view, makeRng(1), 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view, makeRng(1), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 21).actions).toEqual(solo(level, 21).actions);
    }
  });
});
