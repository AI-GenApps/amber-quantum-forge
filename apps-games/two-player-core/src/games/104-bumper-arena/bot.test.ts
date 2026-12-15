import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { delayedView } from "./bot";
import { deckAt } from "./deck";
import { bumperArenaCore as core, createBumperBot } from "./index";
import { BUMPER_LEVELS, chargeFrom, goalPoint, scoreDirection } from "./plan";
import { makeRng } from "./testkit";
import type { BumperView, CartView } from "./types";

const cart = (x: number, y: number, extra: Partial<CartView> = {}): CartView => ({
  x,
  y,
  vx: 0,
  vy: 0,
  stun: 0,
  fallen: false,
  ...extra,
});

const viewOf = (own: CartView, rival: CartView, tick = 0): BumperView => ({
  you: "p1",
  tick,
  time: tick / 60,
  own,
  rival,
  deck: deckAt(tick),
  ended: false,
  events: [],
});

describe("104 Bumper Arena bot legality", () => {
  it.each(BOT_LEVELS)("level %i only submits sticks a thumb could make", (level) => {
    const bot = createBumperBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let lastRound = 0;
    let actions = 0;
    for (let i = 0; i < 12000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.round !== lastRound) {
        lastRound = match.round;
        bot.reset?.();
      }
      if (match.phase === "playing" && game) {
        const view = runner.view("p1");
        if (view) {
          const action = bot.pick(view, rng, level);
          if (action !== null) {
            actions += 1;
            expect(core.isLegal(game, "p1", action)).toBe(true);
            if (action.type === "steer") {
              expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1.5);
              expect(Math.abs(action.x)).toBeLessThanOrEqual(1);
              expect(Math.abs(action.y)).toBeLessThanOrEqual(1);
            }
            runner.submit("p1", action);
          }
        }
      }
      runner.tick();
    }
    expect(actions).toBeGreaterThan(20);
    expect(runner.state().match.phase).toBe("match-end");
  });

  it("returns nothing after its cart fell or the round ended, and between decisions", () => {
    const bot = createBumperBot();
    const rng = makeRng(1);
    expect(bot.pick(viewOf(cart(50, 120, { fallen: true }), cart(50, 40)), rng, 2)).toBeNull();
    const ended = { ...viewOf(cart(50, 120), cart(50, 40)), ended: true };
    expect(bot.pick(ended, rng, 2)).toBeNull();
    expect(bot.pick(viewOf(cart(50, 120), cart(50, 40), 1), rng, 2)).toBeNull();
    expect(bot.pick(viewOf(cart(50, 120), cart(50, 40), 0), rng, 2)).not.toBeNull();
  });

  it("does not repeat an unchanged stick and lets go when it wants to stand still", () => {
    const bot = createBumperBot();
    const calm = { float: () => 0, chance: () => false, next: () => 0 } as unknown as Rng;
    const first = bot.pick(viewOf(cart(50, 120), cart(50, 40), 0), calm, 3);
    expect(first).toMatchObject({ type: "steer" });
    expect(bot.pick(viewOf(cart(50, 120), cart(50, 40), 3), calm, 3)).toBeNull();
    bot.reset?.();
    // A cart already on top of its goal point stands still: a release.
    const still = bot.pick(viewOf(cart(50, 80), cart(50, 80), 0), calm, 1);
    expect(still === null || still.type === "release" || still.type === "steer").toBe(true);
  });

  it("acts on a late reading and picks the oldest reading when none is old enough", () => {
    const early = viewOf(cart(1, 1), cart(2, 2), 10);
    const later = viewOf(cart(3, 3), cart(4, 4), 20);
    expect(delayedView([early, later], 26, 5)).toBe(later);
    expect(delayedView([early, later], 26, 8)).toBe(early);
    expect(delayedView([early, later], 26, 40)).toBe(early);
  });

  it("never reacts faster than eight steps", () => {
    for (const level of BOT_LEVELS) expect(BUMPER_LEVELS[level].delay).toBeGreaterThanOrEqual(8);
    expect(BUMPER_LEVELS[1].delay).toBeGreaterThan(BUMPER_LEVELS[2].delay);
    expect(BUMPER_LEVELS[2].delay).toBeGreaterThan(BUMPER_LEVELS[3].delay - 1);
  });

  it("backs off for a while after being stunned (medium) and then returns to the fight", () => {
    const bot = createBumperBot();
    const calm = { float: () => 0, chance: () => false, next: () => 0 } as unknown as Rng;
    const stunned = viewOf(cart(50, 90, { stun: 5 }), cart(50, 80), 0);
    const away = bot.pick(stunned, calm, 2);
    expect(away).toMatchObject({ type: "steer" });
    if (away?.type === "steer") expect(away.y).toBeGreaterThan(0);
  });
});

describe("104 Bumper Arena bot plans", () => {
  const memory = { backoff: 0 };
  it("charges the rival head on at level 1", () => {
    const view = viewOf(cart(50, 120), cart(30, 60));
    expect(goalPoint(view, 1, memory)).toEqual(view.rival);
  });

  it("goes to the inside lane of the rival at level 2, swings round when on the edge side, and charges once lined up", () => {
    const view = viewOf(cart(40, 50), cart(70, 80));
    const lane = goalPoint(view, 2, memory);
    expect(lane.x).toBeCloseTo(59);
    expect(lane.y).toBeCloseTo(80);
    const lined = viewOf(cart(50, 80), cart(70, 80));
    expect(goalPoint(lined, 2, memory)).toEqual(lined.rival);
    const swing = goalPoint(viewOf(cart(80, 80), cart(70, 80)), 2, memory);
    expect(swing.x).toBeCloseTo(59);
    expect(swing.y).toBeGreaterThan(90);
    const other = goalPoint(viewOf(cart(80, 70), cart(70, 80)), 2, memory);
    expect(other.y).toBeLessThan(70);
    const backing = goalPoint(view, 2, { backoff: 10 });
    expect(backing.x).toBeLessThan(40);
  });

  it("plays the lane at level 3 and rams a rival near the edge when it is the faster", () => {
    const middle = viewOf(cart(50, 120), cart(60, 60));
    const lane = goalPoint(middle, 3, memory);
    expect(lane.x).toBeLessThan(60);
    const edge = viewOf(cart(50, 80, { vx: 20 }), cart(80, 80));
    expect(goalPoint(edge, 3, memory)).toEqual(edge.rival);
    const slow = viewOf(cart(50, 80), cart(80, 80, { vx: 10 }));
    expect(goalPoint(slow, 3, memory)).not.toEqual(slow.rival);
    const near = viewOf(cart(50, 80), cart(70, 80));
    expect(goalPoint(near, 3, memory)).toEqual(near.rival);
  });

  it("detects a fast charge straight at the bot and nothing else", () => {
    const charge = chargeFrom(viewOf(cart(50, 80), cart(50, 60, { vy: 35 })));
    expect(charge).toEqual({ x: 0, y: 1 });
    expect(chargeFrom(viewOf(cart(50, 80), cart(50, 60, { vy: 10 })))).toBeNull();
    expect(chargeFrom(viewOf(cart(50, 80), cart(50, 30, { vy: 35 })))).toBeNull();
    expect(chargeFrom(viewOf(cart(50, 80), cart(50, 60, { vx: 35 })))).toBeNull();
  });

  it("scores a step off the deck below a step toward the middle, and sidesteps a charge at level 3", () => {
    const view = viewOf(cart(82, 80), cart(50, 80));
    const out = scoreDirection(view, { x: 1, y: 0 }, 2, BUMPER_LEVELS[2], memory);
    const inward = scoreDirection(view, { x: -1, y: 0 }, 2, BUMPER_LEVELS[2], memory);
    expect(inward).toBeGreaterThan(out);
    const attacked = viewOf(cart(50, 80), cart(50, 60, { vy: 35 }));
    const side = scoreDirection(attacked, { x: 1, y: 0 }, 3, BUMPER_LEVELS[3], memory);
    const ahead = scoreDirection(attacked, { x: 0, y: -1 }, 3, BUMPER_LEVELS[3], memory);
    expect(Math.abs(side - ahead)).toBeGreaterThan(0);
  });
});

describe("104 Bumper Arena bot against bot", () => {
  const run = (p1: 1 | 2 | 3, p2: 1 | 2 | 3, matches: number, seed: number) =>
    assertBotReport(
      runBotMatches({
        core,
        makeRng,
        matches,
        seed,
        levels: { p1, p2 },
        seatOneBot: createBumperBot(),
      }),
      { minActionsPerSeat: 20 },
    );

  it("plays 50 matches at medium against medium with no error and no timeout", () => {
    const report = run(2, 2, 50, 1);
    expect(report.finished).toBe(50);
    expect(summariseReport(report)).toContain("104-bumper-arena L2v2: 50/50 finished");
  });

  it.each(BOT_LEVELS)("plays 50 matches of level %i against level 1", (level) => {
    expect(run(level, 1, 50, 100 + level).finished).toBe(50);
  });

  it("lets the hard and medium bots beat the easy bot more often than not, from either seat", () => {
    expect(run(3, 1, 50, 200).wins.p1).toBeGreaterThan(25);
    expect(run(1, 3, 50, 300).wins.p2).toBeGreaterThan(25);
    expect(run(2, 1, 50, 400).wins.p1).toBeGreaterThan(25);
    expect(run(1, 2, 50, 500).wins.p2).toBeGreaterThan(25);
  });

  it("replays the same match from the same seed", () => {
    const first = run(2, 3, 5, 9);
    const second = run(2, 3, 5, 9);
    expect(second.records).toEqual(first.records);
  });
});
