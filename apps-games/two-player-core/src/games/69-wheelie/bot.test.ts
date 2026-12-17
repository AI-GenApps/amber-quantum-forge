import { describe, expect, it } from "vitest";
import { createWheelieBot, WHEELIE_BOT_LEVELS, WRONG_STEPS } from "./bot";
import { LIFT_ANGLE } from "./constants";
import { fresh, makeRng } from "./helpers.testkit";
import { core } from "./index";
import { newBike } from "./physics";
import type { Bike, WheelieState } from "./types";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** Plays seat 1's bot alone on the road until the run is over; returns its time in seconds. */
const solo = (level: Level, seed: number, check = true): { seconds: number; actions: number } => {
  const bot = createWheelieBot();
  const rng = makeRng(seed);
  const stepRng = makeRng(seed + 1000);
  let state: WheelieState = fresh(seed);
  let actions = 0;
  while (core.outcome(state) === null) {
    const action = bot.pick(core.view(state, "p1"), rng, level);
    if (action !== null) {
      if (check) expect(core.isLegal(state, "p1", action)).toBe(true);
      state = core.apply(state, "p1", action, { rng: stepRng });
      actions += 1;
    }
    state = core.step?.(state, { rng: stepRng }) ?? state;
  }
  return { seconds: state.bikes.p1.time / 60, actions };
};

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const medianOf = (level: Level): number =>
  median(Array.from({ length: 40 }, (_, i) => solo(level, i + 1, false).seconds));

const viewWith = (me: Partial<Bike>, tick = 100) => {
  const state: WheelieState = {
    tick,
    bikes: { p1: { ...newBike(), ...me }, p2: newBike() },
    over: false,
  };
  return core.view(state, "p1");
};

describe("69 wheelie: bot", () => {
  it("is on the core and does nothing when the run or round is over", () => {
    expect(core.bot).toBeDefined();
    const bot = createWheelieBot();
    const rng = makeRng(1);
    expect(bot.pick(viewWith({ phase: "landed", time: 50 }), rng, 3)).toBeNull();
    expect(bot.pick({ ...viewWith({}), over: true }, rng, 3)).toBeNull();
  });

  it.each(LEVELS)("level %s only submits holds the rules accept", (level) => {
    for (let seed = 1; seed <= 6; seed += 1) {
      expect(solo(level, seed).actions).toBeGreaterThan(0);
    }
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) expect(solo(level, 9)).toEqual(solo(level, 9));
  });

  it("holds the throttle to lift the front wheel, then lets go to coast in the band", () => {
    const bot = createWheelieBot();
    const rng = makeRng(1);
    expect(bot.pick(viewWith({ phase: "flat", a: 0 }), rng, 3)).toEqual({
      type: "hold",
      throttle: true,
      brake: false,
    });
    const settled = createWheelieBot();
    const calm = viewWith({ phase: "up", a: 45, w: 0, upAt: 10, throttle: true });
    const first = settled.pick(calm, rng, 3);
    expect(first).toEqual({ type: "hold", throttle: false, brake: false });
  });

  it("throttles below the band and brakes above it, after its reaction delay", () => {
    const rng = makeRng(1);
    for (const level of LEVELS) {
      const { delay, low, high } = WHEELIE_BOT_LEVELS[level];
      const bot = createWheelieBot();
      let first: unknown = null;
      for (let i = 0; i <= delay + 2 && first === null; i += 1) {
        first = bot.pick(
          viewWith({ phase: "up", a: high + 10, w: 0, upAt: 1 }, 100 + i),
          rng,
          level,
        );
        if (first !== null) expect(i).toBeLessThanOrEqual(delay);
      }
      expect(first).toEqual({ type: "hold", throttle: false, brake: true });
      const low1 = createWheelieBot();
      expect(
        low1.pick(viewWith({ phase: "up", a: low - 10, w: 0, upAt: 1, brake: true }), rng, level),
      ).toEqual({ type: "hold", throttle: true, brake: false });
    }
  });

  it("acts on the angle it saw `delay` steps ago, not the current one", () => {
    const bot = createWheelieBot();
    const rng = makeRng(1);
    const { delay } = WHEELIE_BOT_LEVELS[3];
    // the first reading is a high angle; the bike then sags quickly
    let last: unknown = "never";
    for (let i = 0; i <= delay; i += 1) {
      last = bot.pick(
        viewWith({ phase: "up", a: i === 0 ? 60 : 44, w: 0, upAt: 1 }, 100 + i),
        rng,
        3,
      );
    }
    // `delay` steps in, it still acts on the stale 60 degrees and brakes
    expect(last).toEqual({ type: "hold", throttle: false, brake: true });
    // one step later the stale reading is gone: 44 degrees is in the band, so it lets go
    const next = bot.pick(
      viewWith({ phase: "up", a: 44, w: 0, upAt: 1, brake: true }, 100 + delay + 1),
      rng,
      3,
    );
    expect(next).toEqual({ type: "hold", throttle: false, brake: false });
  });

  it("predicts the angle ahead from the pitch speed at hard only", () => {
    const rng = makeRng(1);
    const rising = { phase: "up" as const, a: 44, w: 60, upAt: 1 };
    const hard = createWheelieBot();
    const medium = createWheelieBot();
    const pick = (bot: ReturnType<typeof createWheelieBot>, level: Level) => {
      let action: unknown = null;
      for (let i = 0; i < 30 && action === null; i += 1) {
        action = bot.pick(viewWith({ ...rising, throttle: true }, 100 + i), rng, level);
      }
      return action;
    };
    // hard sees 44 + 60 * 9 / 60 = 53 degrees ahead, above its band, so it lets go of the throttle and brakes
    expect(pick(hard, 3)).toEqual({ type: "hold", throttle: false, brake: true });
    // medium reads 44 degrees: inside its band, so it only releases the throttle
    expect(pick(medium, 2)).toEqual({ type: "hold", throttle: false, brake: false });
  });

  it("slips onto the wrong pedal for 0.3 s when the slip chance fires", () => {
    const slippy = createWheelieBot({
      ...WHEELIE_BOT_LEVELS,
      3: { ...WHEELIE_BOT_LEVELS[3], delay: 0, lookAhead: 0, wrongPerSecond: 60 },
    });
    const rng = makeRng(1);
    // wants throttle (flat) but slips to the brake
    const slip = slippy.pick(viewWith({ phase: "flat", a: 0 }), rng, 3);
    expect(slip).toEqual({ type: "hold", throttle: false, brake: true });
    expect(WRONG_STEPS).toBe(18);
    // with slips switched off, it asks for the right pedal again
    const steady = createWheelieBot({
      ...WHEELIE_BOT_LEVELS,
      3: { ...WHEELIE_BOT_LEVELS[3], delay: 0, lookAhead: 0, wrongPerSecond: 0 },
    });
    expect(steady.pick(viewWith({ phase: "flat", a: 0 }), rng, 3)).toEqual({
      type: "hold",
      throttle: true,
      brake: false,
    });
  });

  it("sends nothing when the pedals already match what it wants", () => {
    const bot = createWheelieBot();
    const rng = makeRng(1);
    expect(bot.pick(viewWith({ phase: "flat", a: 0, throttle: true }), rng, 3)).toBeNull();
  });

  it("starts with a clean memory after reset", () => {
    const bot = createWheelieBot();
    const rng = makeRng(1);
    for (let i = 0; i < 40; i += 1)
      bot.pick(viewWith({ phase: "up", a: 70, w: 0, upAt: 1 }, 100 + i), rng, 3);
    bot.reset?.();
    // the stale high readings are gone: the first look at 44 degrees gives a coast, not a brake
    const after = bot.pick(viewWith({ phase: "up", a: 45, w: 0, upAt: 1, brake: true }), rng, 3);
    expect(after).toEqual({ type: "hold", throttle: false, brake: false });
  });

  it("holds the lift angle constant: easy sits wider than hard", () => {
    expect(WHEELIE_BOT_LEVELS[1].high - WHEELIE_BOT_LEVELS[1].low).toBeGreaterThan(
      WHEELIE_BOT_LEVELS[2].high - WHEELIE_BOT_LEVELS[2].low,
    );
    expect(WHEELIE_BOT_LEVELS[2].high - WHEELIE_BOT_LEVELS[2].low).toBeGreaterThan(
      WHEELIE_BOT_LEVELS[3].high - WHEELIE_BOT_LEVELS[3].low,
    );
    expect(LIFT_ANGLE).toBeLessThan(WHEELIE_BOT_LEVELS[1].low);
  });

  it("lands each level's median wheelie in its range alone on the road", () => {
    const easy = medianOf(1);
    const medium = medianOf(2);
    const hard = medianOf(3);
    expect(easy).toBeGreaterThanOrEqual(4);
    expect(easy).toBeLessThanOrEqual(9);
    expect(medium).toBeGreaterThanOrEqual(10);
    expect(medium).toBeLessThanOrEqual(18);
    expect(hard).toBeGreaterThanOrEqual(19);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
  });
});
