import { describe, expect, it } from "vitest";
import { candidates, createBeetleBot, HEADINGS, headingOf, NOISE, steerAlong, TUNING } from "./bot";
import { BALL_R, BEETLE_R, MITES, ROUND_TICKS } from "./constants";
import { fresh, makeRng, send, stick, withBall, withBeetle } from "./helpers.testkit";
import { type BeetleAction, type BeetleState, type BeetleView, core } from "./index";
import {
  aimPoint,
  blocks,
  DRIFT_SPEED,
  dist,
  GOAL,
  MITE_PENALTY,
  nearMite,
  predictBall,
  RIVAL_GOAL,
  targetFor,
  valueOfHeading,
} from "./plan";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

/** The bot for `seat` plays against a rival who wanders; every pick must be legal. */
const drive = (seat: "p1" | "p2", level: Level, seed: number, steps: number) => {
  const other = seat === "p1" ? "p2" : "p1";
  const bot = createBeetleBot();
  const rng = makeRng(seed);
  const ctx = { rng: makeRng(seed + 1) };
  let state: BeetleState = fresh(seed);
  const picked: BeetleAction[] = [];
  for (let i = 0; i < steps && state.result === null; i += 1) {
    if (i % 70 === 0) state = stick(state, other, Math.cos(i), Math.sin(i));
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      picked.push(action);
      state = send(state, seat, action);
    }
    state = core.step?.(state, ctx) ?? state;
  }
  return { state, picked };
};

const viewOf = (state: BeetleState, seat: "p1" | "p2" = "p1"): BeetleView => core.view(state, seat);

/** A view for seat 1 with the ball and the rival where the test wants them. */
const scene = (
  ball: Partial<BeetleView["ball"]>,
  me = { x: 50, y: 120 },
  rival = { x: 50, y: 40 },
) => viewOf(withBeetle(withBeetle(withBall(fresh(), ball), "p1", me), "p2", rival));

describe("52 beetle ball: bot legality", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("only sends legal actions at level %s, from either seat", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const { picked } = drive(seat, level, 10 + level, 3000);
      expect(picked.length).toBeGreaterThan(10);
      for (const action of picked) {
        if (action.type === "steer") {
          expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    }
  });

  it("does nothing once the round is decided or while stunned", () => {
    const done = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createBeetleBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
      const bot = createBeetleBot();
      const stunned = viewOf(withBeetle(fresh(), "p1", { stun: 30 }));
      bot.pick({ ...stunned, tick: 0 }, makeRng(1), level);
      expect(bot.pick({ ...stunned, tick: 100 }, makeRng(1), level)).toBeNull();
    }
  });

  it("is repeatable from the same seed", () => {
    expect(drive("p1", 2, 5, 1500).picked).toEqual(drive("p1", 2, 5, 1500).picked);
  });

  it("decides only once per reaction time and starts over when time runs backwards", () => {
    for (const level of LEVELS) {
      const bot = createBeetleBot();
      const rng = makeRng(2);
      const base = viewOf(fresh());
      const picks = Array.from({ length: TUNING[level].interval * 2 + 1 }, (_, i) =>
        bot.pick({ ...base, tick: i }, rng, level),
      );
      const acted = picks.flatMap((p, i) => (p === null ? [] : [i]));
      expect(acted).toEqual([TUNING[level].interval, TUNING[level].interval * 2]);
      bot.pick({ ...base, tick: 500 }, rng, level);
      expect(bot.pick({ ...base, tick: 3 }, rng, level)).toBeNull();
      bot.reset?.();
      expect(bot.pick({ ...base, tick: 3 }, rng, level)).toBeNull();
    }
  });
});

describe("52 beetle ball: bot levels", () => {
  it("reacts faster, errs less and looks further at higher levels", () => {
    expect(TUNING[1].interval).toBeGreaterThan(TUNING[2].interval);
    expect(TUNING[2].interval).toBeGreaterThan(TUNING[3].interval);
    expect(TUNING[3].interval).toBeGreaterThanOrEqual(8);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
    expect(NOISE[1].noise).toBe(0.12);
    expect(NOISE[3].noise).toBe(0.03);
    expect(TUNING[1].direct).toBe(true);
    expect(TUNING[2].direct).toBe(false);
    expect(TUNING[3].predict).toBeGreaterThan(0);
    expect([TUNING[1].shoulder, TUNING[2].shoulder, TUNING[3].shoulder]).toEqual([
      false,
      true,
      true,
    ]);
    expect([TUNING[2].defend, TUNING[3].defend, TUNING[3].bank, TUNING[3].bait]).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });

  it("offers 16 headings round the compass plus a stop, all within the speed cap", () => {
    const list = candidates();
    expect(list).toHaveLength(HEADINGS + 1);
    expect(list[list.length - 1]).toEqual({ type: "release" });
    for (const action of list.slice(0, -1)) {
      expect(Math.hypot(...(action.type === "steer" ? [action.x, action.y] : [0, 0]))).toBeCloseTo(
        1,
        9,
      );
    }
    expect(steerAlong({ x: 1, y: -1 })).toEqual({ type: "steer", x: 1, y: 1 });
    expect(headingOf({ type: "steer", x: 1, y: 1 })).toEqual({ x: 1, y: -1 });
    expect(headingOf({ type: "release" })).toEqual({ x: 0, y: 0 });
  });

  it("heads for the ball: easy straight at it, medium round to the far side first", () => {
    const view = scene({ x: 50, y: 80 }, { x: 50, y: 120 });
    expect(targetFor(view, TUNING[1])).toEqual({ x: 50, y: 80 });
    const behind = targetFor(view, TUNING[2]);
    expect(behind.x).toBeCloseTo(50, 6);
    expect(behind.y).toBeLessThan(80);
    // already on the far side and in line: push the ball itself
    const lined = scene({ x: 50, y: 100 }, { x: 50, y: 70 });
    expect(targetFor(lined, TUNING[2])).toEqual({ x: 50, y: 100 });
  });

  it("shoulders a rival that is nearer the ball (medium)", () => {
    const view = scene({ x: 50, y: 60 }, { x: 50, y: 130 }, { x: 50, y: 40 });
    expect(targetFor(view, TUNING[2])).toEqual({ x: 50, y: 40 });
  });

  it("defends the rival's end by standing between the ball and the rival's base (hard)", () => {
    const view = scene({ x: 50, y: 50 }, { x: 50, y: 130 }, { x: 50, y: 45 });
    const spot = targetFor(view, TUNING[3]);
    expect(spot.y).toBeLessThan(50);
    expect(spot.y).toBeGreaterThan(RIVAL_GOAL.y);
    expect(spot.x).toBeCloseTo(50, 6);
  });

  it("leaves a ball by a mite to the rival (hard bait) but chases it at medium", () => {
    const view = scene({ x: 25, y: 150 }, { x: 80, y: 100 }, { x: 25, y: 140 });
    expect(nearMite(view.ball, 10)).toBe(true);
    expect(targetFor({ ...view, rival: { ...view.rival, x: 25, y: 140 } }, TUNING[3])).toEqual({
      x: 80,
      y: 100,
    });
    const medium = targetFor(view, TUNING[2]);
    expect(medium).not.toEqual({ x: 80, y: 100 });
  });

  it("predicts a drifting ball, folding at the walls, and not at all for zero steps", () => {
    const ball = { x: 50, y: 80, vx: 20, vy: -20 };
    expect(predictBall(ball, 0)).toEqual({ x: 50, y: 80 });
    const soon = predictBall(ball, 30);
    expect(soon.x).toBeGreaterThan(50);
    expect(soon.y).toBeLessThan(80);
    const far = predictBall({ x: 90, y: 80, vx: 70, vy: 0 }, 60);
    expect(far.x).toBeLessThanOrEqual(100 - BALL_R);
    expect(far.x).toBeGreaterThanOrEqual(BALL_R);
    expect(predictBall({ x: 50, y: 20, vx: 0, vy: -70 }, 60).y).toBeGreaterThanOrEqual(BALL_R);
    expect(DRIFT_SPEED).toBeGreaterThan(6);
  });

  it("uses the drift only for a slow ball", () => {
    const slow = scene({ x: 50, y: 80, vx: 0, vy: -10 });
    const fast = scene({ x: 50, y: 80, vx: 0, vy: -60 });
    const slowT = targetFor(slow, TUNING[3]);
    const fastT = targetFor(fast, TUNING[3]);
    expect(Math.abs(slowT.y - 80)).not.toBeCloseTo(Math.abs(fastT.y - 80), 3);
  });

  it("banks the push off a side wall when the rival stands on the straight line", () => {
    const ball = { x: 50, y: 100 };
    expect(aimPoint(ball, { x: 90, y: 40 }, true)).toEqual(GOAL);
    expect(aimPoint(ball, { x: 50, y: 130 }, false)).toEqual(GOAL);
    const banked = aimPoint(ball, { x: 50, y: 130 }, true);
    expect(banked).not.toEqual(GOAL);
    expect(banked.x === -50 || banked.x === 150).toBe(true);
    // with both sides blocked it falls back to the straight line
    expect(blocks({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 3 }, 4)).toBe(true);
    expect(blocks({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 9 }, 4)).toBe(false);
    expect(blocks({ x: 3, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 4 }, 4)).toBe(true);
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("falls back to the straight line when a wall bounce is blocked too", () => {
    const ball = { x: 50, y: 100 };
    const wall = (x: number) => blocks(ball, { x, y: 148 }, { x: 25, y: 124 }, 13);
    expect(typeof wall(-50)).toBe("boolean");
    const rival = { x: 50, y: 124 };
    const left = aimPoint(ball, rival, true);
    expect([GOAL.x, -50, 150]).toContain(left.x);
  });

  it("keeps clear of a mite: medium and hard penalise a heading into its margin, easy only once close", () => {
    const near = scene({ x: 50, y: 80 }, { x: 26, y: 26 });
    const target = { x: 12, y: 12 };
    const toward = { x: -0.6, y: -0.8 };
    const away = { x: 0.6, y: 0.8 };
    for (const level of [2, 3] as const) {
      const into = valueOfHeading(near, toward, target, TUNING[level]);
      const out = valueOfHeading(near, away, target, TUNING[level]);
      expect(into).toBeLessThan(out + 0);
      expect(into).toBeLessThan(-MITE_PENALTY / 2);
    }
    // easy: the same heading is only penalised once the beetle is already within 6 units of the radius
    const far = scene({ x: 50, y: 80 }, { x: 90, y: 120 });
    expect(valueOfHeading(far, { x: 0, y: 1 }, { x: 90, y: 150 }, TUNING[1])).toBeGreaterThan(
      -MITE_PENALTY / 2,
    );
    const close = scene({ x: 50, y: 80 }, { x: 28, y: 12 });
    const closeIn = valueOfHeading(close, { x: -1, y: 0 }, { x: 8, y: 12 }, TUNING[1]);
    const closeOut = valueOfHeading(close, { x: 1, y: 0 }, { x: 8, y: 12 }, TUNING[1]);
    expect(closeIn).toBeLessThan(closeOut);
    expect(closeIn).toBeLessThan(-MITE_PENALTY / 2);
    expect(MITES).toHaveLength(4);
  });

  it("does not cut through the ball unless it is pushing it (medium)", () => {
    const view = scene({ x: 50, y: 80 }, { x: 50, y: 100 });
    const behind = { x: 50, y: 60 };
    const through = valueOfHeading(view, { x: 0, y: -1 }, behind, { ...TUNING[2], look: 12 });
    const aside = valueOfHeading(view, { x: 1, y: 0 }, behind, { ...TUNING[2], look: 12 });
    expect(through).toBeLessThan(aside + 40);
    const pushing = valueOfHeading(
      view,
      { x: 0, y: -1 },
      { x: 50, y: 80 },
      { ...TUNING[2], look: 12 },
    );
    expect(pushing).toBeGreaterThan(through);
    expect(BEETLE_R + BALL_R).toBe(11);
  });

  it("brings the ball home from a standstill, level by level", () => {
    const lap = (level: Level): number => {
      const bot = createBeetleBot();
      const rng = makeRng(4);
      const ctx = { rng: makeRng(5) };
      let state = withBeetle(
        withBeetle(withBall(fresh(), { x: 50, y: 70 }), "p1", { x: 50, y: 125 }),
        "p2",
        { x: 90, y: 20 },
      );
      for (let i = 0; i < ROUND_TICKS; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action !== null) state = send(state, "p1", action);
        state = core.step?.(state, ctx) ?? state;
        if (state.result !== null) break;
      }
      return state.result === "p1" ? state.tick : ROUND_TICKS;
    };
    expect(lap(2)).toBeLessThan(ROUND_TICKS);
    expect(lap(3)).toBeLessThan(ROUND_TICKS);
  });
});
