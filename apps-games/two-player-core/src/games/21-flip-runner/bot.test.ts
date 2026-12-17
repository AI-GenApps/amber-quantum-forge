import { describe, expect, it } from "vitest";
import { createFlipBot, FLIP_BOT_LEVELS } from "./bot";
import { flip, fresh, makeRng, wait } from "./helpers.testkit";
import {
  core,
  FLIP_TICKS,
  type FlipState,
  type FlipView,
  ROUND_CAP_TICKS,
  type ViewZone,
} from "./index";

const LEVELS = [1, 2, 3] as const;

/** Runs the bot alone on seat 1 for a round (seat 2 cannot be hit), checking each flip is legal. */
const solo = (level: 1 | 2 | 3, seed: number, levels = FLIP_BOT_LEVELS) => {
  const bot = createFlipBot(levels);
  const rng = makeRng(seed);
  let state: FlipState = fresh(seed);
  let flips = 0;
  while (state.runners.p1.alive && state.tick < ROUND_CAP_TICKS) {
    const action = bot.pick(core.view(state, "p1"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p1", action)).toBe(true);
      state = flip(state, "p1");
      flips += 1;
    }
    const next = wait(state, 1);
    // Keep the rival out of the way: only seat 1 is under test.
    state = { ...next, result: null, runners: { ...next.runners, p2: { ...state.runners.p2 } } };
  }
  return {
    lived: state.runners.p1.diedAt ?? ROUND_CAP_TICKS,
    flips,
    alive: state.runners.p1.alive,
  };
};

const perfect = (level: 1 | 2 | 3) => ({
  ...FLIP_BOT_LEVELS,
  [level]: { ...FLIP_BOT_LEVELS[level], late: 0, spurious: 0 },
});

const zoneAt = (patch: Partial<ViewZone>): ViewZone => ({
  id: 0,
  wall: 0,
  kind: "gap",
  start: 0,
  end: 100,
  ahead: 300,
  ...patch,
});

const viewOf = (patch: Partial<FlipView>): FlipView => ({
  ...core.view(fresh(), "p1"),
  zones: [],
  ...patch,
});

describe("21 flip runner: bot", () => {
  it("is on the core and does nothing when it is out or the round is decided", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      const bot = createFlipBot();
      expect(bot.pick(viewOf({ alive: false }), makeRng(1), level)).toBeNull();
      expect(bot.pick(viewOf({ result: "p2" }), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only flips when the rules accept it and flips often", (level) => {
    let total = 0;
    for (let seed = 1; seed <= 6; seed += 1) total += solo(level, seed).flips;
    expect(total).toBeGreaterThan(10);
  });

  it.each(LEVELS)("level %s without a slip clears every zone of a whole round", (level) => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const result = solo(level, seed, perfect(level));
      expect(result.alive, `level ${level} seed ${seed} died at ${result.lived}`).toBe(true);
    }
  });

  it("lives longer at higher levels", () => {
    const mean = (level: 1 | 2 | 3) => {
      let total = 0;
      for (let seed = 1; seed <= 30; seed += 1) total += solo(level, seed).lived;
      return total / 30;
    };
    const [easy, medium, hard] = [mean(1), mean(2), mean(3)];
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(easy).toBeLessThan(40 * 60);
    expect(hard).toBeGreaterThan(40 * 60);
  });

  it("waits its reaction time, never under 8 steps, after a zone comes into view", () => {
    const view = (tick: number) => viewOf({ tick, zones: [zoneAt({ ahead: 5 })] });
    for (const level of LEVELS) {
      const wait = Math.max(8, FLIP_BOT_LEVELS[level].reactTicks);
      const bot = createFlipBot(perfect(level));
      for (let tick = 100; tick < 100 + wait; tick += 1) {
        expect(bot.pick(view(tick), makeRng(1), level)).toBeNull();
      }
      expect(bot.pick(view(100 + wait), makeRng(1), level)).toEqual({ type: "flip" });
    }
    expect(FLIP_BOT_LEVELS[1].reactTicks).toBeGreaterThan(FLIP_BOT_LEVELS[2].reactTicks);
    expect(FLIP_BOT_LEVELS[2].reactTicks).toBeGreaterThan(FLIP_BOT_LEVELS[3].reactTicks);
  });

  it("flips later at hard than at easy: easy keeps a bigger margin", () => {
    const first = (level: 1 | 2 | 3) => {
      const bot = createFlipBot(perfect(level));
      bot.pick(viewOf({ tick: 100, zones: [zoneAt({ ahead: 300 })] }), makeRng(1), level);
      for (let ahead = 300; ahead > -10; ahead -= 1) {
        const view = viewOf({ tick: 1000, zones: [zoneAt({ ahead })] });
        if (bot.pick(view, makeRng(1), level) !== null) return ahead;
      }
      return -10;
    };
    expect(first(1)).toBeGreaterThan(first(2));
    expect(first(2)).toBeGreaterThan(first(3));
    // Hard still flips while the landing fits: about 46 pt of flight at 240 pt/s.
    expect(first(3)).toBeGreaterThanOrEqual((240 * FLIP_TICKS) / 60);
  });

  it("only reads the nearest 3 zones at easy", () => {
    const near = (id: number, ahead: number) => zoneAt({ id, wall: 1, ahead });
    const zones = [near(0, 200), near(1, 210), near(2, 220), zoneAt({ id: 3, wall: 0, ahead: 5 })];
    const view = viewOf({ tick: 300, zones });
    const warmup = (level: 1 | 2 | 3) => {
      const bot = createFlipBot(perfect(level));
      bot.pick({ ...view, tick: 200 }, makeRng(1), level);
      return bot.pick(view, makeRng(1), level);
    };
    expect(warmup(1)).toBeNull();
    expect(warmup(2)).toEqual({ type: "flip" });
    expect(warmup(3)).toEqual({ type: "flip" });
  });

  it("ignores zones on the other wall", () => {
    const bot = createFlipBot(perfect(3));
    const view = viewOf({ tick: 300, wall: 0, zones: [zoneAt({ wall: 1, ahead: 5 })] });
    bot.pick({ ...view, tick: 200 }, makeRng(1), 3);
    expect(bot.pick(view, makeRng(1), 3)).toBeNull();
    expect(bot.pick({ ...view, wall: 1 }, makeRng(1), 3)).toEqual({ type: "flip" });
  });

  it("does not flip while it cannot, in flight or in recovery", () => {
    const bot = createFlipBot(perfect(3));
    const view = viewOf({ tick: 300, zones: [zoneAt({ ahead: 5 })] });
    bot.pick({ ...view, tick: 200 }, makeRng(1), 3);
    expect(bot.pick({ ...view, canFlip: false, air: 5 }, makeRng(1), 3)).toBeNull();
    expect(bot.pick(view, makeRng(1), 3)).toEqual({ type: "flip" });
  });

  it("is sometimes too late and then the zone hits it", () => {
    const always = { ...FLIP_BOT_LEVELS, 3: { ...FLIP_BOT_LEVELS[3], late: 1 } };
    const bot = createFlipBot(always);
    const view = viewOf({ tick: 300, zones: [zoneAt({ ahead: 5 })] });
    bot.pick({ ...view, tick: 200 }, makeRng(1), 3);
    expect(bot.pick(view, makeRng(1), 3)).toBeNull();
    expect(solo(3, 2, always).alive).toBe(false);
  });

  it("flips for no reason now and then at easy, never at medium or hard", () => {
    expect(FLIP_BOT_LEVELS[2].spurious).toBe(0);
    expect(FLIP_BOT_LEVELS[3].spurious).toBe(0);
    const idle = (level: 1 | 2 | 3) => {
      const bot = createFlipBot();
      const rng = makeRng(7);
      let count = 0;
      for (let tick = 0; tick < 6000; tick += 1) {
        const zones = [zoneAt({ id: Math.floor(tick / 10), wall: 1, ahead: 250 })];
        if (bot.pick(viewOf({ tick, zones }), rng, level) !== null) count += 1;
      }
      return count;
    };
    expect(idle(1)).toBeGreaterThan(5);
    expect(idle(2)).toBe(0);
    expect(idle(3)).toBe(0);
  });

  it("starts fresh after a reset or when the round clock restarts", () => {
    const bot = createFlipBot(perfect(3));
    const view = viewOf({ tick: 400, zones: [zoneAt({ ahead: 5 })] });
    bot.pick(view, makeRng(1), 3);
    expect(bot.pick({ ...view, tick: 410 }, makeRng(1), 3)).toEqual({ type: "flip" });
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 420 }, makeRng(1), 3)).toBeNull();
    expect(bot.pick({ ...view, tick: 5 }, makeRng(1), 3)).toBeNull();
    bot.pick({ ...view, tick: 400 }, makeRng(1), 3);
    expect(bot.pick({ ...view, tick: 3 }, makeRng(1), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 12)).toEqual(solo(level, 12));
    }
  });
});
