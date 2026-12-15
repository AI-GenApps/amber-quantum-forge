import { describe, expect, it } from "vitest";
import {
  candidates,
  createBeachBot,
  DASH,
  HEADINGS,
  headingOf,
  NOISE,
  REACTION_TICKS,
  steerAlong,
} from "./bot";
import { fresh, makeRng, place, send, wait, withBall } from "./helpers.testkit";
import { type BallState, type BallView, core } from "./index";
import { predictBall, reach, seenBall, shouldDash, TACTICS, targetFor, unit } from "./tactics";

const LEVELS = [1, 2, 3] as const;

/** Seat 2's bot against a seat 1 that wanders; every action it picks must be legal. */
const drive = (state: BallState, level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createBeachBot();
  const rng = makeRng(seed);
  let next = state;
  let picks = 0;
  let dashes = 0;
  for (let i = 0; i < steps && next.result === null; i += 1) {
    if (i % 60 === 0) next = send(next, "p1", { type: "steer", x: Math.cos(i), y: Math.sin(i) });
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      picks += 1;
      if (action.type === "dash") dashes += 1;
      expect(core.isLegal(next, "p2", action)).toBe(true);
      next = send(next, "p2", action);
    }
    next = wait(next, 1);
  }
  return { state: next, picks, dashes };
};

/** A seat-1 view of a hand-made situation (seat frame: own end at the bottom). */
const scene = (
  me: { x: number; y: number; vx?: number; vy?: number; cooldown?: number },
  ball: { x: number; y: number; vx?: number; vy?: number },
  rival: { x: number; y: number; cooldown?: number } = { x: 50, y: 30 },
): BallView => {
  const base = core.view(fresh(), "p1");
  return {
    ...base,
    me: { ...base.me, vx: 0, vy: 0, ...me },
    ball: { vx: 0, vy: 0, ...ball },
    rival: { ...base.rival, ...rival },
  };
};

describe("111 beach ball: bot", () => {
  it("is on the core and silent once the round is decided", () => {
    expect(core.bot).toBeDefined();
    const done = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createBeachBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("reacts faster, errs less and knows more at higher levels", () => {
    expect(REACTION_TICKS[1]).toBeGreaterThan(REACTION_TICKS[2]);
    expect(REACTION_TICKS[2]).toBeGreaterThan(REACTION_TICKS[3]);
    expect(REACTION_TICKS[3]).toBeGreaterThanOrEqual(8);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
    expect(TACTICS[1].predict).toBeLessThan(TACTICS[2].predict);
    expect(TACTICS[2].predict).toBeLessThan(TACTICS[3].predict);
    expect([TACTICS[1].behind, TACTICS[2].behind, TACTICS[3].behind]).toEqual([false, true, true]);
    expect([TACTICS[1].bank, TACTICS[2].bank, TACTICS[3].bank]).toEqual([false, false, true]);
    expect([TACTICS[1].clear, TACTICS[2].clear, TACTICS[3].punish]).toEqual([false, true, true]);
  });

  it("offers 16 headings and a release, all legal", () => {
    const list = candidates();
    expect(list).toHaveLength(HEADINGS + 1);
    for (const action of list) expect(core.isLegal(fresh(), "p2", action)).toBe(true);
    expect(steerAlong({ x: 0, y: 1 })).toEqual({ type: "steer", x: 0, y: -1 });
    expect(headingOf({ type: "steer", x: 0, y: 1 })).toEqual({ x: 0, y: -1 });
    expect(headingOf({ type: "release" })).toEqual({ x: 0, y: 0 });
    expect(headingOf(DASH)).toEqual({ x: 0, y: 0 });
  });

  it("waits out its reaction time, then acts once and waits again", () => {
    const view = core.view(fresh(), "p2");
    for (const level of LEVELS) {
      const bot = createBeachBot();
      const rng = makeRng(2);
      expect(bot.pick({ ...view, tick: 0 }, rng, level)).toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] - 1 }, rng, level)).toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] }, rng, level)).not.toBeNull();
      expect(bot.pick({ ...view, tick: REACTION_TICKS[level] + 1 }, rng, level)).toBeNull();
    }
  });

  it("starts its timer again after a long gap and when time runs backwards", () => {
    const view = core.view(fresh(), "p2");
    const bot = createBeachBot();
    const rng = makeRng(2);
    bot.pick({ ...view, tick: 400 }, rng, 2);
    expect(bot.pick({ ...view, tick: 900 }, rng, 2)).toBeNull();
    expect(bot.pick({ ...view, tick: 900 + REACTION_TICKS[2] }, rng, 2)).not.toBeNull();
    expect(bot.pick({ ...view, tick: 0 }, rng, 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 5 }, rng, 2)).toBeNull();
  });

  it.each(LEVELS)("only ever sends legal actions at level %s, from either seat", (level) => {
    for (let seed = 1; seed <= 3; seed += 1) {
      expect(drive(fresh(seed), level, seed, 1500).picks).toBeGreaterThan(3);
    }
    const top = drive(withBall(place(fresh(4), "p2", 50, 70), 50, 90), level, 4, 600);
    expect(top.picks).toBeGreaterThan(3);
  });

  it("dashes at least once over a long game at the higher levels", () => {
    const total = [2, 3].map((level) =>
      [1, 2, 3, 4].reduce(
        (sum, seed) => sum + drive(fresh(seed), level as 2 | 3, seed, 2400).dashes,
        0,
      ),
    );
    expect(total[0]).toBeGreaterThan(0);
    expect(total[1]).toBeGreaterThan(0);
  });
});

describe("111 beach ball: bot reasoning", () => {
  it("predicts the ball with drag, and with wall bounces when asked", () => {
    const ball = { x: 90, y: 80, vx: 60, vy: 0 };
    const free = predictBall(ball, 30, false);
    const banked = predictBall(ball, 30, true);
    expect(free.x).toBeGreaterThan(92);
    expect(banked.x).toBeLessThanOrEqual(92 + 1e-6);
    expect(banked.vx).toBeLessThan(0);
    expect(predictBall({ x: 10, y: 80, vx: -60, vy: 0 }, 30, true).vx).toBeGreaterThan(0);
    expect(predictBall(ball, 0, true)).toEqual(ball);
    expect(free.vx).toBeLessThan(60);
  });

  it("sees the ball where it is at easy, and ahead at higher levels", () => {
    const view = scene({ x: 50, y: 130 }, { x: 50, y: 100, vx: 0, vy: 40 });
    expect(seenBall(view, TACTICS[1])).toBe(view.ball);
    expect(seenBall(view, TACTICS[2]).y).toBeGreaterThan(100);
  });

  it("sends the easy swimmer straight at the ball", () => {
    const view = scene({ x: 50, y: 130 }, { x: 30, y: 110 });
    expect(targetFor(view, 1)).toEqual(view.ball);
  });

  it("gets behind the ball on the line from the rival's end at medium and hard", () => {
    const view = scene({ x: 90, y: 150 }, { x: 40, y: 100 });
    for (const level of [2, 3] as const) {
      const target = targetFor(view, level);
      expect(target.y).toBeGreaterThan(view.ball.y);
    }
  });

  it("goes through the ball once it is behind it", () => {
    const view = scene({ x: 50, y: 135 }, { x: 50, y: 110 });
    expect(targetFor(view, 2).y).toBeLessThan(115);
    expect(Math.abs(targetFor(view, 2).x - 50)).toBeLessThan(5);
  });

  it("falls back to its end when the ball is in the rival's half, and defends on a line at hard", () => {
    const view = scene({ x: 20, y: 100 }, { x: 80, y: 40 });
    expect(targetFor(view, 2)).toEqual({ x: 50, y: 138 });
    expect(targetFor(view, 3)).toEqual({ x: 65, y: 130 });
    expect(targetFor(view, 1)).toEqual(view.ball);
  });

  it("banks the ball off a wall when the rival's swimmer blocks the straight path from the side, at hard", () => {
    const at = (level: 2 | 3, ballX: number, rivalX: number) =>
      targetFor(scene({ x: 50, y: 140 }, { x: ballX, y: 110 }, { x: rivalX, y: 30 }), level);
    // the rival sits on the straight line: bank off the right wall, so stand farther out to the left
    expect(at(3, 20, 41).x).toBeLessThan(at(3, 20, 90).x - 3);
    // a clear path, or a ball in the middle of the pool, is played straight
    expect(at(3, 20, 90).x).toBeCloseTo(at(2, 20, 90).x, 6);
    expect(at(3, 50, 50).x).toBeCloseTo(at(3, 50, 10).x, 6);
    // medium never banks
    expect(at(2, 20, 41).x).toBeCloseTo(at(2, 20, 90).x, 6);
  });

  it("keeps a heading's reach inside the swimmer's own half", () => {
    expect(reach({ x: 50, y: 90 }, { x: 0, y: -1 }, 60).y).toBe(84);
    expect(reach({ x: 50, y: 150 }, { x: 0, y: 1 }, 60).y).toBe(153);
    expect(reach({ x: 90, y: 120 }, { x: 1, y: 0 }, 60).x).toBe(93);
    expect(unit({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual({ x: 0, y: 0 });
  });

  it("dashes only when moving at a ball that is in reach and the dash is ready", () => {
    const at = (cooldown: number) =>
      scene({ x: 50, y: 130, vx: 0, vy: -36, cooldown }, { x: 50, y: 112 });
    for (const level of LEVELS) expect(shouldDash(at(0), level)).toBe(true);
    expect(shouldDash(at(10), 2)).toBe(false);
    expect(shouldDash(scene({ x: 50, y: 130, vx: 0, vy: 36 }, { x: 50, y: 112 }), 2)).toBe(false);
    expect(shouldDash(scene({ x: 50, y: 130, vx: 0, vy: -3 }, { x: 50, y: 112 }), 2)).toBe(false);
    expect(shouldDash(scene({ x: 50, y: 130, vx: 0, vy: -36 }, { x: 50, y: 60 }), 3)).toBe(false);
  });

  it("clears a ball heading at its end from farther out, and punishes a rival who just dashed", () => {
    const heading = scene({ x: 50, y: 150, vx: 0, vy: -36 }, { x: 50, y: 118, vx: 0, vy: 30 });
    expect(shouldDash(heading, 1)).toBe(false);
    expect(shouldDash(heading, 2)).toBe(true);
    const mid = scene(
      { x: 50, y: 130, vx: 0, vy: -36 },
      { x: 50, y: 95 },
      { x: 50, y: 30, cooldown: 60 },
    );
    expect(shouldDash(mid, 2)).toBe(false);
    expect(shouldDash(mid, 3)).toBe(true);
    expect(shouldDash({ ...mid, rival: { ...mid.rival, cooldown: 0 } }, 3)).toBe(false);
  });

  it("sends a dash action when a swimmer runs at a ball in reach", () => {
    const view = { ...scene({ x: 50, y: 130, vx: 0, vy: -36 }, { x: 50, y: 112 }), tick: 0 };
    const bot = createBeachBot();
    bot.pick(view, makeRng(1), 3);
    expect(bot.pick({ ...view, tick: REACTION_TICKS[3] }, makeRng(1), 3)).toEqual(DASH);
  });
});
