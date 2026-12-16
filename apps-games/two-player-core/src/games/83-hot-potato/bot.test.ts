import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { context, fresh, holding, makeRng, meterAt } from "./helpers.testkit";
import {
  core,
  createPotatoBot,
  crossings,
  FUMBLE_LOCK_TICKS,
  halfZoneTicks,
  inZoneAfter,
  type Meter,
  meterView,
  newMeter,
  POTATO_BOT_LEVELS,
  type PotatoBotLevel,
  type PotatoState,
  planThrow,
} from "./index";

interface Throw {
  /** Step of the throw. */
  readonly at: number;
  /** Steps since the bot received the potato. */
  readonly after: number;
  readonly good: boolean;
}

/**
 * Seat 2 (the bot) plays with a perfect seat 1 that throws the moment its marker is in the zone.
 * Every bot action must be legal. Returns the bot's throws.
 */
const play = (
  bot: ReturnType<typeof createPotatoBot>,
  level: BotLevel,
  seed: number,
  steps: number,
  start: PotatoState = { ...fresh(seed, "p2"), fuse: 1_000_000 },
): Throw[] => {
  let state = start;
  const rng = makeRng(seed * 13 + level);
  const world = makeRng(seed);
  const throws: Throw[] = [];
  let received = state.tick;
  let lastHolder = state.holder;
  bot.reset?.();
  for (let i = 0; i < steps; i += 1) {
    if (state.holder !== lastHolder) {
      if (state.holder === "p2") received = state.tick;
      lastHolder = state.holder;
    }
    const oracle = state.holder === "p1" && core.view(state, "p1").meter?.inZone === true;
    if (oracle && core.isLegal(state, "p1", { type: "throw" })) {
      state = core.apply(state, "p1", { type: "throw" }, context);
    }
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      const hit = core.view(state, "p2").meter?.inZone === true;
      throws.push({ at: state.tick, after: state.tick - received, good: hit });
      state = core.apply(state, "p2", action, context);
      if (!hit) received = state.tick + FUMBLE_LOCK_TICKS;
    }
    state = core.step?.(state, { rng: world }) ?? state;
  }
  return throws;
};

const share = (throws: readonly Throw[]): number =>
  throws.filter((t) => !t.good).length / throws.length;

describe("83 hot potato: planning a throw", () => {
  const meters = (n: number): Meter[] =>
    Array.from({ length: n }, (_, i) => newMeter(i % 8, makeRng(i + 1)));

  it("finds when the marker crosses the middle of the zone, going up and going down", () => {
    for (const meter of meters(60)) {
      const view = meterView(meter);
      const [first, second, third] = crossings(view) as [number, number, number];
      expect(first).toBeLessThanOrEqual(second);
      expect(third).toBe(first + meter.period);
      for (const at of [first, second]) {
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThan(meter.period);
        expect(inZoneAfter(meter, at)).toBe(true);
      }
    }
  });

  it("always lands in the zone when it never fumbles", () => {
    const steady: PotatoBotLevel = { ...POTATO_BOT_LEVELS[1], fumble: 0 };
    const rng = makeRng(2);
    for (const meter of meters(300)) {
      const delay = planThrow(meterView(meter), steady, rng);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(inZoneAfter(meter, delay)).toBe(true);
    }
  });

  it("misses the zone almost every time when it always fumbles", () => {
    const clumsy: PotatoBotLevel = { ...POTATO_BOT_LEVELS[3], fumble: 1 };
    const rng = makeRng(3);
    let missed = 0;
    const list = meters(300);
    for (const meter of list) {
      const delay = planThrow(meterView(meter), clumsy, rng);
      expect(delay).toBeGreaterThanOrEqual(0);
      if (!inZoneAfter(meter, delay)) missed += 1;
    }
    expect(missed / list.length).toBeGreaterThan(0.95);
  });

  it("measures the half width of the zone in steps", () => {
    expect(halfZoneTicks(meterView(meterAt(0)))).toBeCloseTo(0.26 * 21, 9);
  });
});

describe("83 hot potato: bot behaviour", () => {
  it("only submits legal throws at every level", () => {
    for (const level of BOT_LEVELS) {
      const bot = createPotatoBot();
      for (let seed = 1; seed <= 10; seed += 1) {
        expect(play(bot, level, seed, 4000).length).toBeGreaterThan(3);
      }
    }
  });

  it("waits at least the reaction floor after it gets the potato", () => {
    for (const level of BOT_LEVELS) {
      const bot = createPotatoBot();
      for (let seed = 1; seed <= 20; seed += 1) {
        for (const t of play(bot, level, seed, 2500)) expect(t.after).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("fumbles about as often as each level says", () => {
    const rate = (level: BotLevel): number => {
      const bot = createPotatoBot();
      const all: Throw[] = [];
      for (let seed = 1; seed <= 60; seed += 1) all.push(...play(bot, level, seed, 4000));
      return share(all);
    };
    const [easy, medium, hard] = [rate(1), rate(2), rate(3)] as const;
    expect(easy).toBeGreaterThan(0.25);
    expect(easy).toBeLessThan(0.45);
    expect(medium).toBeGreaterThan(0.1);
    expect(medium).toBeLessThan(0.26);
    expect(hard).toBeLessThan(0.12);
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it("reacts faster at higher levels", () => {
    const first = (level: BotLevel): number => {
      const bot = createPotatoBot();
      const afters: number[] = [];
      for (let seed = 1; seed <= 80; seed += 1) {
        const throws = play(bot, level, seed, 600, holding("p2", newMeter(0, makeRng(seed))));
        if (throws[0]) afters.push(throws[0].after);
      }
      return afters.reduce((a, b) => a + b, 0) / afters.length;
    };
    const [easy, hard] = [first(1), first(3)];
    expect(easy).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThanOrEqual(POTATO_BOT_LEVELS[3].reaction.meanTicks - 6);
  });

  it("throws once per hold: after a fumble it waits out the lockout and plans again", () => {
    const clumsy: PotatoBotLevel = { ...POTATO_BOT_LEVELS[2], fumble: 1 };
    const bot = createPotatoBot({ 1: clumsy, 2: clumsy, 3: clumsy });
    const start = holding("p2", newMeter(0, makeRng(4)));
    const throws = play(bot, 2, 4, 900, start);
    expect(throws.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < throws.length; i += 1) {
      const gap = (throws[i] as Throw).at - (throws[i - 1] as Throw).at;
      if (!(throws[i - 1] as Throw).good) expect(gap).toBeGreaterThan(FUMBLE_LOCK_TICKS + 8);
    }
  });

  it("does nothing when it does not hold the potato, in flight or while locked out", () => {
    const bot = createPotatoBot();
    const rng = makeRng(1);
    const others = [
      holding("p1", meterAt(21)),
      { ...holding("p2", meterAt(21)), holder: null, flight: { to: "p2" as const, left: 9 } },
      { ...holding("p2", meterAt(21)), locks: { p1: 0, p2: 20 } },
    ];
    for (const state of others) {
      for (let i = 0; i < 80; i += 1) {
        expect(bot.pick(core.view({ ...state, tick: i }, "p2"), rng, 3)).toBeNull();
      }
    }
  });

  it("ignores how hot the potato is: the same throws whatever the heat", () => {
    const bot = createPotatoBot();
    const botB = createPotatoBot();
    const rngA = makeRng(9);
    const rngB = makeRng(9);
    const cool = core.view(holding("p2", meterAt(5), { fuse: 5000 }), "p2");
    const hot = core.view(holding("p2", meterAt(5), { fuse: 20 }), "p2");
    expect(hot.heat).toBe("flaming");
    expect(cool.heat).toBe("warm");
    let throwsSeen = 0;
    for (let i = 0; i < 120; i += 1) {
      const a = bot.pick({ ...cool, tick: i }, rngA, 2);
      const b = botB.pick({ ...hot, tick: i }, rngB, 2);
      expect(a).toEqual(b);
      if (a) throwsSeen += 1;
    }
    expect(throwsSeen).toBeGreaterThan(0);
  });

  it("starts fresh after reset", () => {
    const bot = createPotatoBot();
    const start = () => holding("p2", newMeter(0, makeRng(8)));
    const a = play(bot, 3, 8, 300, start());
    const b = play(bot, 3, 8, 300, start());
    expect(b).toEqual(a);
  });

  it("reads only the public view, so a seed gives the same throws", () => {
    for (const level of BOT_LEVELS) {
      const run = () => play(createPotatoBot(), level, 12, 2000);
      expect(run()).toEqual(run());
    }
  });
});
