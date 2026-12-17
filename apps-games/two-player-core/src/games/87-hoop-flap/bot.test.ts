import { describe, expect, it } from "vitest";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import { createHoopBot, fallTime, HOVER_GAP, IDLE_HOVER, LEVELS } from "./bot";
import { fresh, makeRng, parked, ringOf, score, wait, withBall } from "./helpers.testkit";
import { core } from "./index";
import { GRAVITY, type HoopState } from "./types";

const ALL = [1, 2, 3] as const;
type Level = (typeof ALL)[number];

/** Plays one bot alone on seat 2 until it wins or `maxSteps` pass; every flap is checked as legal. */
const solo = (level: Level, seed: number, maxSteps = 9000) => {
  const bot = createHoopBot();
  const rng = makeRng(seed);
  let state: HoopState = fresh(seed);
  const flaps: number[] = [];
  while (core.outcome(state) === null && state.tick < maxSteps) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      flaps.push(state.tick);
      state = core.apply(state, "p2", action, { rng });
    }
    state = wait(state, 1);
  }
  return { flaps, state };
};

/** A bot that has already seen the current ring for long enough to act on it. */
const primed = (state: HoopState, level: Level, seed = 1) => {
  const bot = createHoopBot();
  const rng = makeRng(seed);
  const first = { ...core.view(withBall(state, "p2", { y: 0, vy: 0 }), "p2"), tick: 0 };
  bot.pick(first, rng, level);
  return { bot, rng };
};

const at300 = (state: HoopState) => ({ ...core.view(state, "p2"), tick: 300 });

describe("87 hoop flap: bot", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it("never reacts faster than the 8-step floor", () => {
    for (const level of ALL)
      expect(LEVELS[level].reaction).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
    expect(LEVELS[1].reaction).toBeGreaterThan(LEVELS[2].reaction);
    expect(LEVELS[2].reaction).toBeGreaterThan(LEVELS[3].reaction);
  });

  it.each(
    ALL,
  )("level %s only sends flaps the rules accept and reaches 10 baskets alone", (level) => {
    const { state, flaps } = solo(level, 3);
    expect(flaps.length).toBeGreaterThan(20);
    expect(state.winner).toBe("p2");
    expect(state.courts.p2.baskets).toBe(10);
    expect(state.tick).toBeLessThan(9000);
  });

  it("gets better with the level: the hard bot is quicker than the easy bot over many rounds", () => {
    const mean = (level: Level) => {
      let sum = 0;
      for (let seed = 1; seed <= 20; seed += 1) sum += solo(level, seed).state.tick;
      return sum / 20;
    };
    expect(mean(3)).toBeLessThan(mean(1));
  });

  it("is deterministic for the same seed", () => {
    for (const level of ALL) expect(solo(level, 21).flaps).toEqual(solo(level, 21).flaps);
  });

  it("hovers around a default height before a ring is up, then above the ring height", () => {
    const high = createHoopBot();
    const rng = makeRng(2);
    // no ring is up for 0.4 s after a basket; the bot keeps the ball up at the idle height
    let state = score(fresh(), "p2");
    state = withBall(state, "p2", { x: 100, y: IDLE_HOVER + 100, vx: 0, vy: 0 });
    const view = core.view(state, "p2");
    expect(view.ring.active).toBe(false);
    expect(high.pick(view, rng, 3)).toEqual({ type: "flap" });
    const above = withBall(state, "p2", { y: IDLE_HOVER - 20, vy: 0 });
    expect(high.pick(core.view(above, "p2"), rng, 3)).toBeNull();
    // with the ring up and acted on, the hover line sits HOVER_GAP above the ring (give or take the error)
    const ready = wait(withBall(state, "p2", { y: 380 }), 40);
    const ring = ringOf(ready, "p2");
    const flapped = createHoopBot();
    const under = withBall(ready, "p2", {
      x: ring.x + 200,
      y: ring.y - HOVER_GAP + 40,
      vx: 0,
      vy: 0,
    });
    const level1 = { ...core.view(under, "p2"), tick: 400 };
    // first call sees the ring at tick 400; the reaction time has to pass before the ring matters
    expect(flapped.pick(level1, rng, 1)).toBeNull();
  });

  it("flaps quickly when far below the hover line and waits for the ball to slow when close", () => {
    const bot = createHoopBot();
    const rng = makeRng(4);
    const state = parked(fresh());
    // far below: flap even while rising at -200
    const far = withBall(state, "p2", { y: 380, vy: -200 });
    expect(bot.pick(core.view(far, "p2"), rng, 3)).toEqual({ type: "flap" });
    // far below and rising faster than -250: leave it
    const fast = withBall(state, "p2", { y: 380, vy: -290 });
    expect(createHoopBot().pick(core.view(fast, "p2"), rng, 3)).toBeNull();
    // just under the hover line and still rising: wait
    const ring = ringOf(state, "p2");
    const hover = ring.y - HOVER_GAP;
    const close = withBall(state, "p2", { y: hover + 10, vy: -100 });
    expect(createHoopBot().pick({ ...core.view(close, "p2"), tick: 0 }, rng, 3)).toBeNull();
  });

  it("lets the ball fall once it is lined up with the ring and leaves it alone until it passes", () => {
    const base = wait(parked(fresh()), 1);
    const ring = ringOf(base, "p2");
    const { bot, rng } = primed(base, 1, 6);
    // lined up and above the ring, falling: no flap even though it is below the hover line
    const lined = withBall(base, "p2", { x: ring.x, y: ring.y - 30, vx: 0, vy: 60 });
    expect(bot.pick(at300(lined), rng, 1)).toBeNull();
    // still committed one step later even if the ball is now far outside the capture band
    const drifted = withBall(base, "p2", { x: ring.x + 120, y: ring.y - 10, vx: 0, vy: 150 });
    expect(bot.pick({ ...at300(drifted), tick: 301 }, rng, 1)).toBeNull();
    // once past the ring plane it climbs again
    const below = withBall(base, "p2", { x: ring.x + 120, y: ring.y + 40, vx: 0, vy: 150 });
    expect(bot.pick({ ...at300(below), tick: 302 }, rng, 1)).toEqual({ type: "flap" });
  });

  it("medium leads the drift and easy does not", () => {
    const base = wait(parked(fresh()), 1);
    const ring = ringOf(base, "p2");
    const view = (dx: number, vx: number) =>
      at300(withBall(base, "p2", { x: ring.x + dx, y: ring.y - 30, vx, vy: 60 }));
    const pick = (dx: number, vx: number, level: Level) => {
      const { bot, rng } = primed(base, level);
      return bot.pick(view(dx, vx), rng, level);
    };
    // 45 pt left of the ring, drifting toward it: both let the ball fall
    expect(pick(-45, 90, 1)).toBeNull();
    expect(pick(-45, 90, 2)).toBeNull();
    // 45 pt right of the ring, drifting away: easy (tolerance 50) still lets go, medium sees it leaving
    expect(pick(45, 90, 1)).toBeNull();
    expect(pick(45, 90, 2)).toEqual({ type: "flap" });
  });

  it("hard predicts the drift to the ring plane, including the side walls", () => {
    const base = wait(parked(fresh()), 1);
    const ring = ringOf(base, "p2");
    const t = fallTime(ring.y - 60, 0, ring.y);
    const view = (x: number, vx: number) =>
      at300(withBall(base, "p2", { x, y: ring.y - 60, vx, vy: 0 }));
    // lands on the ring centre: it leaves the ball alone
    const a = primed(base, 3);
    expect(a.bot.pick(view(ring.x - 90 * t, 90), a.rng, 3)).toBeNull();
    // the same ball a long way off: no plan, no drop; it stays above the hover line, so no flap yet
    const b = primed(base, 3);
    expect(b.bot.pick(view(ring.x + 100, 90), b.rng, 3)).toBeNull();
    // below the hover line and not lined up: it flaps to stay above the ring
    const c = primed(base, 3);
    const low = at300(withBall(base, "p2", { x: ring.x + 100, y: ring.y + 40, vx: 90, vy: 0 }));
    expect(c.bot.pick(low, c.rng, 3)).toEqual({ type: "flap" });
  });

  it("plans a flap now when that alone lands the fall in the ring", () => {
    const rng = makeRng(12);
    const base = wait(parked(fresh()), 1);
    const ring = ringOf(base, "p2");
    const tFlap = fallTime(ring.y - 20, -300, ring.y);
    const state = withBall(base, "p2", { x: ring.x - 90 * tFlap, y: ring.y - 20, vx: 90, vy: 100 });
    const view = { ...core.view(state, "p2"), tick: 300 };
    const bot = createHoopBot();
    expect(bot.pick(view, rng, 3)).toEqual({ type: "flap" });
    // after the planned flap it leaves the ball alone while it rises and falls
    const rising = { ...view, ball: { ...view.ball, vy: -300, y: ring.y - 40 }, tick: 301 };
    expect(bot.pick(rising, rng, 3)).toBeNull();
  });

  it("does not trust a plan that would hit the ceiling", () => {
    const rng = makeRng(14);
    const base = wait(parked(fresh()), 1);
    const ring = ringOf(base, "p2");
    const state = withBall(base, "p2", { x: ring.x, y: 20, vx: 0, vy: 0 });
    const view = { ...core.view(state, "p2"), tick: 300 };
    // a flap from y = 20 would climb past the ceiling, so no plan; the ball is above the hover line: wait
    expect(createHoopBot().pick(view, rng, 3)).toBeNull();
  });

  it("sometimes flaps late at the easy level and almost never at hard", () => {
    const late = (level: Level) => {
      let count = 0;
      for (let seed = 0; seed < 300; seed += 1) {
        const bot = createHoopBot();
        const state = withBall(parked(fresh()), "p2", { y: 380, vy: 0 });
        const view = { ...core.view(state, "p2"), tick: 0 };
        if (bot.pick(view, makeRng(seed), level) === null) count += 1;
      }
      return count;
    };
    expect(late(1)).toBeGreaterThan(20);
    expect(late(3)).toBeLessThan(late(1));
  });

  it("does nothing after the match is decided and starts over after reset", () => {
    const bot = createHoopBot();
    const rng = makeRng(2);
    const won: HoopState = { ...fresh(), winner: "p1" };
    expect(bot.pick(core.view(won, "p2"), rng, 3)).toBeNull();
    bot.pick(core.view(fresh(), "p2"), rng, 3);
    bot.reset?.();
    const low = withBall(parked(fresh()), "p2", { y: 380, vy: 0 });
    expect(bot.pick(core.view(low, "p2"), makeRng(3), 3)).toEqual({ type: "flap" });
  });

  it("falls for the time the maths says", () => {
    expect(fallTime(100, 0, 100)).toBe(0);
    expect(fallTime(0, 0, 100)).toBeCloseTo(Math.sqrt(200 / GRAVITY), 9);
    expect(fallTime(100, -300, 100)).toBeCloseTo(0.75, 9);
  });
});
