import { describe, expect, it } from "vitest";
import { createStampedeBot, MISTIME_MAX, STAMPEDE_BOT_LEVELS } from "./bot";
import { fresh, hazard, jump, makeRng, runnerWith, wait, withHazards } from "./helpers.testkit";
import { core, SAFE_CENTRE } from "./index";
import type { StampedeState } from "./types";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** A level table where every level has the same, chosen setting. */
const only = (patch: Partial<(typeof STAMPEDE_BOT_LEVELS)[1]>) => ({
  1: { ...STAMPEDE_BOT_LEVELS[1], ...patch },
  2: { ...STAMPEDE_BOT_LEVELS[2], ...patch },
  3: { ...STAMPEDE_BOT_LEVELS[3], ...patch },
});

/** Seat 2 is kept alive by the harness here so the seat 1 bot can be watched on its own. */
const solo = (level: Level, seed: number, seconds = 60) => {
  const bot = createStampedeBot();
  const rng = makeRng(seed);
  let state: StampedeState = fresh(seed);
  let jumps = 0;
  for (let tick = 0; tick < seconds * 60; tick += 1) {
    const action = bot.pick(core.view(state, "p1"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p1", action)).toBe(true);
      state = jump(state, "p1");
      jumps += 1;
    }
    state = wait(state, 1);
    if (!state.runners.p1.alive)
      return { diedAt: state.tick, jumps, cleared: state.runners.p1.cleared };
    state = {
      ...state,
      winner: null,
      runners: { ...state.runners, p2: { jumpAt: null, alive: true, cleared: 0 } },
    };
  }
  return { diedAt: null, jumps, cleared: state.runners.p1.cleared };
};

describe("93 stampede: bot", () => {
  it("is on the core and does nothing once the round is decided", () => {
    expect(core.bot).toBeDefined();
    const done: StampedeState = { ...fresh(), winner: "p2" };
    for (const level of LEVELS) {
      expect(createStampedeBot().pick(core.view(done, "p1"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only jumps when the rules allow it", (level) => {
    let jumps = 0;
    for (let seed = 1; seed <= 6; seed += 1) jumps += solo(level, seed, 30).jumps;
    expect(jumps).toBeGreaterThan(6);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) expect(solo(level, 12, 30)).toEqual(solo(level, 12, 30));
  });

  it("lasts longer at higher levels", () => {
    const lasted = (level: Level): number => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed += 1) total += solo(level, seed).diedAt ?? 3600;
      return total / 20;
    };
    const [easy, medium, hard] = [lasted(1), lasted(2), lasted(3)];
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(easy / 60).toBeLessThan(15);
    expect(hard / 60).toBeGreaterThan(40);
  });

  it("clears most hazards at the hard level, and each jump has a hazard under it", () => {
    let cleared = 0;
    let jumps = 0;
    for (let seed = 1; seed <= 10; seed += 1) {
      const result = solo(3, seed, 40);
      cleared += result.cleared;
      jumps += result.jumps;
    }
    expect(cleared).toBeGreaterThan(200);
    expect(jumps).toBeLessThan(cleared * 1.1);
  });

  it("jumps for a hazard at the middle of the safe stretch, and not before its reaction time", () => {
    const rng = makeRng(1);
    const exact = only({ error: 0, mistimed: 0, lapse: 0 });
    for (const level of LEVELS) {
      const { reaction } = exact[level];
      const bot = createStampedeBot(exact);
      const target = hazard({ arrive: 200 });
      let at = -1;
      for (let tick = 0; tick < 200 && at < 0; tick += 1) {
        const state = withHazards([target], { tick });
        const view = core.view(state, "p1");
        if (bot.pick(view, rng, level) !== null) at = tick;
      }
      // the hazard is first announced at step 119; it jumps at the best moment 200 - 16.5 (rounded)
      expect(at).toBe(Math.round(200 - SAFE_CENTRE));
      expect(at).toBeGreaterThanOrEqual(119 + reaction);
    }
  });

  it("never reacts sooner than its reaction time after first seeing a hazard", () => {
    const rng = makeRng(1);
    const eager = only({ error: 0, mistimed: 0, lapse: 0, reaction: 40 });
    const bot = createStampedeBot(eager);
    const target = hazard({ arrive: 150 });
    let at = -1;
    for (let tick = 0; tick < 150 && at < 0; tick += 1) {
      if (bot.pick(core.view(withHazards([target], { tick }), "p1"), rng, 2) !== null) at = tick;
    }
    // announced at 69; its best moment (133.5) is later than 69 + 40, so it waits for that
    expect(at).toBe(Math.round(150 - SAFE_CENTRE));
    const slow = only({ error: 0, mistimed: 0, lapse: 0, reaction: 100 });
    const bot2 = createStampedeBot(slow);
    let late = -1;
    for (let tick = 0; tick < 250 && late < 0; tick += 1) {
      if (bot2.pick(core.view(withHazards([target], { tick }), "p1"), rng, 2) !== null) late = tick;
    }
    expect(late).toBe(69 + 100);
  });

  it("waits for the runner to be able to jump instead of submitting an illegal tap", () => {
    const bot = createStampedeBot(only({ error: 0, mistimed: 0, lapse: 0, reaction: 0 }));
    const rng = makeRng(1);
    // the second hazard comes 35 steps after the first: before the runner has recovered
    const first = hazard({ id: 0, arrive: 100 });
    const second = hazard({ id: 1, arrive: 135, side: "right" });
    let state = withHazards([first, second]);
    const log: number[] = [];
    for (let tick = 0; tick < 150; tick += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action !== null) {
        expect(core.isLegal(state, "p1", action)).toBe(true);
        state = jump(state, "p1");
        log.push(state.tick);
      }
      state = wait(state, 1);
      state = { ...state, winner: null, runners: { ...state.runners, p2: runnerWith() } };
    }
    expect(log).toHaveLength(2);
    expect((log[1] ?? 0) - (log[0] ?? 0)).toBeGreaterThanOrEqual(39);
    expect(state.runners.p1.alive).toBe(true);
    expect(state.runners.p1.cleared).toBe(2);
  });

  it("lapses on a hazard at the lapse rate, and jumps at a wrong time when mistimed", () => {
    const rng = makeRng(2);
    const skipAll = createStampedeBot(only({ error: 0, mistimed: 0, lapse: 1 }));
    const target = hazard({ arrive: 150 });
    let jumped = false;
    for (let tick = 0; tick < 200; tick += 1) {
      if (skipAll.pick(core.view(withHazards([target], { tick }), "p1"), rng, 1) !== null)
        jumped = true;
    }
    expect(jumped).toBe(false);
    const off = createStampedeBot(only({ error: 0, mistimed: 1, lapse: 0, reaction: 0 }));
    let at = -1;
    for (let tick = 0; tick < 200 && at < 0; tick += 1) {
      if (off.pick(core.view(withHazards([target], { tick }), "p1"), rng, 1) !== null) at = tick;
    }
    const best = Math.round(150 - SAFE_CENTRE);
    expect(Math.abs(at - best)).toBeGreaterThanOrEqual(8);
    expect(Math.abs(at - best)).toBeLessThanOrEqual(MISTIME_MAX + 1);
  });

  it("forgets plans for hazards that have gone", () => {
    const bot = createStampedeBot(only({ error: 0, mistimed: 0, lapse: 0, reaction: 0 }));
    const rng = makeRng(1);
    const target = hazard({ arrive: 150 });
    expect(bot.pick(core.view(withHazards([target], { tick: 80 }), "p1"), rng, 3)).toBeNull();
    // the hazard vanishes from the view, so nothing fires at its planned time
    expect(bot.pick(core.view(withHazards([], { tick: 134 }), "p1"), rng, 3)).toBeNull();
    // seen again it is a new plan, made at 134 for 134
    expect(bot.pick(core.view(withHazards([target], { tick: 134 }), "p1"), rng, 3)).toEqual({
      type: "jump",
    });
  });

  it("starts with a clean memory after reset", () => {
    const slow = only({ error: 0, mistimed: 0, lapse: 0, reaction: 30 });
    const target = hazard({ arrive: 150 });
    const rng = makeRng(1);
    const keeps = createStampedeBot(slow);
    keeps.pick(core.view(withHazards([target], { tick: 80 }), "p1"), rng, 3);
    expect(keeps.pick(core.view(withHazards([target], { tick: 134 }), "p1"), rng, 3)).toEqual({
      type: "jump",
    });
    const resets = createStampedeBot(slow);
    resets.pick(core.view(withHazards([target], { tick: 80 }), "p1"), rng, 3);
    resets.reset?.();
    // the old plan is gone: the hazard is a first sighting again, so the 30-step reaction applies
    expect(resets.pick(core.view(withHazards([target], { tick: 134 }), "p1"), rng, 3)).toBeNull();
    expect(resets.pick(core.view(withHazards([target], { tick: 164 }), "p1"), rng, 3)).toEqual({
      type: "jump",
    });
  });

  it("does not jump while the runner is out", () => {
    const bot = createStampedeBot(only({ error: 0, mistimed: 0, lapse: 0, reaction: 0 }));
    const dead = withHazards([hazard({ arrive: 100 })], {
      tick: 90,
      runners: {
        p1: { jumpAt: null, alive: false, cleared: 0 },
        p2: { jumpAt: null, alive: true, cleared: 0 },
      },
    });
    expect(bot.pick(core.view(dead, "p1"), makeRng(1), 3)).toBeNull();
  });
});
