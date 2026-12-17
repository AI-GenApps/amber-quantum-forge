import { describe, expect, it } from "vitest";
import { createSpikeBot, SPIKE_BOT_LEVELS } from "./bot";
import { calm, fresh, makeRng, send, wait, withBird } from "./helpers.testkit";
import { core, ROUND_CAP_TICKS } from "./index";
import type { SpikeState, SpikeView, Wave } from "./types";

const LEVELS = [1, 2, 3] as const;
const context = { rng: makeRng(0) };

/** Flies seat 2 with the bot alone (seat 1 is held at mid-height) and returns how long it lived and its flaps. */
const solo = (level: 1 | 2 | 3, seed: number, start: SpikeState = fresh(seed)) => {
  const bot = createSpikeBot();
  const rng = makeRng(seed);
  let state = start;
  let flaps = 0;
  for (let i = 0; i < ROUND_CAP_TICKS && state.birds.p2.alive; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      state = send(state, "p2", action);
      flaps += 1;
    }
    state = core.step?.(state, context) ?? state;
    state = {
      ...state,
      result: null,
      birds: { ...state.birds, p1: { ...state.birds.p1, y: 160, vy: 0, alive: true } },
    };
  }
  return { lived: state.birds.p2.diedAt ?? ROUND_CAP_TICKS, flaps, state };
};

const viewOf = (patch: Partial<SpikeView> & { waves: readonly Wave[] }): SpikeView => ({
  ...core.view(fresh(), "p2"),
  ...patch,
});
const topWave: Wave = { id: 0, side: "top", depth: 130, start: 160 };
const bottomWave: Wave = { id: 0, side: "bottom", depth: 130, start: 160 };

describe("82 spike flap: bot", () => {
  it("is on the core and does nothing when its bird is out or the round is decided", () => {
    expect(core.bot).toBeDefined();
    const bot = createSpikeBot();
    for (const level of LEVELS) {
      const dead = withBird(fresh(), "p2", { alive: false });
      expect(bot.pick(core.view(dead, "p2"), makeRng(1), level)).toBeNull();
      expect(bot.pick(core.view({ ...fresh(), result: "p1" }, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only flaps legally and keeps flapping while it lives", (level) => {
    for (let seed = 1; seed <= 5; seed += 1) {
      const { flaps } = solo(level, seed);
      expect(flaps).toBeGreaterThan(1);
    }
  });

  it("stays alive longer at higher levels", () => {
    const mean = (level: 1 | 2 | 3) => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed += 1) total += solo(level, seed).lived;
      return total / 20;
    };
    const [easy, medium, hard] = [mean(1), mean(2), mean(3)];
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(hard).toBeGreaterThan(30 * 60);
  });

  it("hard keeps a calm sky for the whole round with no wasted flaps", () => {
    const { lived, flaps } = solo(3, 4, calm(fresh(4)));
    expect(lived).toBe(ROUND_CAP_TICKS);
    expect(flaps).toBeGreaterThan(40);
    expect(flaps).toBeLessThan(120);
  });

  it("flaps unprompted now and then at easy, never at hard", () => {
    const idle = (level: 1 | 2 | 3) => {
      const bot = createSpikeBot();
      const rng = makeRng(3);
      let count = 0;
      for (let i = 0; i < 3000; i += 1) {
        const view = viewOf({ tick: i, y: 100, vy: -50, waves: [] });
        if (bot.pick(view, rng, level) !== null) count += 1;
      }
      return count;
    };
    expect(SPIKE_BOT_LEVELS[3].mistimed).toBe(0);
    expect(idle(1)).toBeGreaterThan(0);
    expect(idle(2)).toBeLessThanOrEqual(idle(1));
    expect(idle(3)).toBe(0);
  });

  it("waits out its reaction time before it moves for a telegraph", () => {
    const bird = { y: 170, vy: 50 };
    for (const level of LEVELS) {
      const early = createSpikeBot().pick(
        viewOf({ ...bird, tick: 164, waves: [bottomWave] }),
        makeRng(2),
        level,
      );
      expect(early).toBeNull();
    }
    const late = createSpikeBot().pick(
      viewOf({ ...bird, tick: 215, waves: [bottomWave], floor: 130 }),
      makeRng(2),
      3,
    );
    expect(late).toEqual({ type: "flap" });
    const seen = createSpikeBot();
    expect(
      seen.pick(viewOf({ ...bird, tick: 164, waves: [bottomWave] }), makeRng(2), 3),
    ).toBeNull();
    expect(seen.pick(viewOf({ ...bird, tick: 190, waves: [bottomWave] }), makeRng(2), 3)).toEqual({
      type: "flap",
    });
  });

  it("never reacts to a telegraph sooner than 8 steps", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const bot = createSpikeBot();
      const rng = makeRng(seed);
      let first = -1;
      for (let tick = 160; tick < 200 && first < 0; tick += 1) {
        const view = viewOf({ y: 170, vy: 50, tick, waves: [bottomWave] });
        if (bot.pick(view, rng, 3) !== null) first = tick;
      }
      expect(first).toBeGreaterThanOrEqual(168);
    }
  });

  it("medium and hard skip a flap that would hit a strip about to extend, easy does not look", () => {
    const base = { y: 190, vy: 100, tick: 185 };
    const unsafe = viewOf({ ...base, waves: [topWave] });
    const safe = viewOf({ ...base, waves: [bottomWave] });
    for (const level of [2, 3] as const) {
      const bot = createSpikeBot();
      bot.pick({ ...unsafe, tick: 160 }, makeRng(4), level);
      expect(bot.pick(unsafe, makeRng(4), level)).toBeNull();
      expect(bot.pick(safe, makeRng(4), level)).toEqual({ type: "flap" });
    }
  });

  it("flaps to avoid the floor when it is about to fall into it", () => {
    const view = viewOf({ y: 262, vy: 200, tick: 10, waves: [] });
    expect(createSpikeBot().pick(view, makeRng(1), 3)).toEqual({ type: "flap" });
    expect(createSpikeBot().pick({ ...view, y: 300 }, makeRng(1), 2)).toEqual({ type: "flap" });
    expect(createSpikeBot().pick({ ...view, y: 60, vy: -200 }, makeRng(1), 3)).toBeNull();
  });

  it("starts fresh after reset or when the round clock restarts", () => {
    const bot = createSpikeBot();
    const rng = makeRng(2);
    const view = viewOf({ y: 170, vy: 50, tick: 400, waves: [bottomWave] });
    bot.pick(view, rng, 3);
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 161 }, makeRng(2), 3)).toBeNull();
    bot.pick({ ...view, tick: 400 }, makeRng(2), 3);
    expect(bot.pick({ ...view, tick: 161 }, makeRng(2), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 12).lived).toBe(solo(level, 12).lived);
      expect(solo(level, 12).flaps).toBe(solo(level, 12).flaps);
    }
    expect(wait(fresh(), 3).tick).toBe(3);
  });
});
