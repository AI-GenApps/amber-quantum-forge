import { describe, expect, it } from "vitest";
import {
  createFlowBot,
  flightCost,
  HOOP_OPEN,
  HORIZON,
  NOISE,
  options,
  SKILL,
  tapValue,
} from "./bot";
import { BALL_R, COOLDOWN_TICKS, START_Y } from "./constants";
import { flyBall, pushed } from "./flight";
import { calm, fresh, makeRng, send, wait, withBall } from "./helpers.testkit";
import { core, type FlowState, type FlowView, type Mover } from "./index";

const LEVELS = [1, 2, 3] as const;

/** Seat 2's bot against a seat 1 that taps at random; every action it picks must be legal. */
const drive = (state: FlowState, level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createFlowBot();
  const rng = makeRng(seed);
  let next = state;
  let picks = 0;
  for (let i = 0; i < steps && next.result === null; i += 1) {
    if (i % 17 === 0 && next.tanks.p1.cooldown.left === 0) {
      next = send(next, "p1", { type: "push", side: i % 2 === 0 ? "left" : "right" });
    }
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      picks += 1;
      expect(core.isLegal(next, "p2", action)).toBe(true);
      next = send(next, "p2", action);
    }
    next = wait(next, 1);
  }
  return { state: next, picks };
};

/** A seat-1 view with the ball somewhere and the water still (or flowing at `current`). */
const scene = (ball: Mover | null, current = 0, cooldown = { left: 0, right: 0 }): FlowView => {
  const base = core.view(fresh(), "p1");
  return { ...base, me: { ...base.me, ball, cooldown }, current };
};

/** The side a level taps when it is sure (no noise): what `tapValue` ranks first. */
const best = (view: FlowView, level: 1 | 2 | 3) =>
  options(view).reduce((a, b) =>
    tapValue(view, b, SKILL[level]) > tapValue(view, a, SKILL[level]) ? b : a,
  );

describe("85 flow hoops: bot", () => {
  it("is on the core and silent when there is no ball, or once the match is decided", () => {
    expect(core.bot).toBeDefined();
    const waiting = withBall(fresh(), "p2", null);
    const done = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createFlowBot().pick(core.view(waiting, "p2"), makeRng(1), level)).toBeNull();
      expect(createFlowBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("reads the ball later, errs more and plans less at lower levels", () => {
    expect(SKILL[1].interval).toBeGreaterThan(SKILL[2].interval);
    expect(SKILL[2].interval).toBeGreaterThan(SKILL[3].interval);
    expect(SKILL[3].interval).toBeGreaterThanOrEqual(8);
    expect(60 / SKILL[2].interval).toBeLessThanOrEqual(4);
    expect(SKILL[1].current).toBe(false);
    expect(SKILL[2].current && SKILL[3].current).toBe(true);
    expect([SKILL[1].plan, SKILL[2].plan, SKILL[3].plan]).toEqual([1, 1, 2]);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
    expect(NOISE[1].random).toBeGreaterThanOrEqual(0.3);
  });

  it("lists only the buttons that are ready, and always the no-tap choice", () => {
    expect(options(scene({ x: 50, y: 60, vx: 0, vy: 0 }))).toEqual([null, "left", "right"]);
    expect(options(scene(null, 0, { left: 3, right: 0 }))).toEqual([null, "right"]);
    expect(options(scene(null, 0, { left: 3, right: 2 }))).toEqual([null]);
  });

  it("waits out its reaction time, then acts once and waits again", () => {
    const base = core.view(fresh(), "p2");
    for (const level of LEVELS) {
      const { interval } = SKILL[level];
      const bot = createFlowBot();
      // a seed where the first decision is a tap: low ball, all levels tap something
      const rng = makeRng(3);
      expect(bot.pick({ ...base, tick: 0 }, rng, level)).toBeNull();
      expect(bot.pick({ ...base, tick: interval - 1 }, rng, level)).toBeNull();
      const picks = Array.from({ length: 40 }, (_, k) => {
        const b = createFlowBot();
        b.pick({ ...base, tick: 0 }, makeRng(k), level);
        return b.pick({ ...base, tick: interval }, makeRng(k), level);
      });
      expect(picks.some((p) => p !== null)).toBe(true);
    }
  });

  it("starts its timer again after a long gap and when time runs backwards", () => {
    const base = core.view(fresh(), "p2");
    const bot = createFlowBot();
    const rng = makeRng(2);
    bot.pick({ ...base, tick: 400 }, rng, 2);
    expect(bot.pick({ ...base, tick: 900 }, rng, 2)).toBeNull();
    expect(bot.pick({ ...base, tick: 0 }, rng, 2)).toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...base, tick: 3 }, rng, 2)).toBeNull();
  });

  it.each(LEVELS)("only ever sends legal pushes at level %s", (level) => {
    for (let seed = 1; seed <= 3; seed += 1) {
      expect(drive(fresh(seed), level, seed, 1800).picks).toBeGreaterThan(10);
    }
  });

  it("sends the same actions a player could, through `push`", () => {
    const { state } = drive(fresh(2), 3, 2, 600);
    expect(state.tanks.p2.count + state.tanks.p2.dealt).toBeGreaterThan(0);
  });
});

describe("85 flow hoops: the flight model", () => {
  it("applies a push to the velocity only", () => {
    const ball = { x: 50, y: 60, vx: 1, vy: 2 };
    expect(pushed(ball, null)).toBe(ball);
    expect(pushed(ball, "left")).toEqual({ x: 50, y: 60, vx: 10, vy: -14 });
    expect(pushed(ball, "right")).toEqual({ x: 50, y: 60, vx: -8, vy: -14 });
  });

  it("follows the real tank in open water away from the rim", () => {
    const start = { x: 30, y: 70, vx: 0, vy: 0 };
    let state = withBall(calm(fresh()), "p1", pushed(start, "left"));
    state = { ...state, flips: [], sign: 1 };
    const real = wait(state, 40).tanks.p1.ball as Mover;
    const model = flyBall(pushed(start, "left"), 6, 40);
    expect(Math.abs(real.x - model.x)).toBeLessThan(1.5);
    expect(Math.abs(real.y - model.y)).toBeLessThan(1.5);
  });

  it("bounces off the walls and the ceiling and the floor", () => {
    expect(flyBall({ x: 6, y: 50, vx: -40, vy: 0 }, 0, 10).vx).toBeGreaterThan(0);
    expect(flyBall({ x: 94, y: 50, vx: 40, vy: 0 }, 0, 10).vx).toBeLessThan(0);
    expect(flyBall({ x: 50, y: 6, vx: 0, vy: -40 }, 0, 10).vy).toBeGreaterThan(0);
    expect(flyBall({ x: 50, y: 74, vx: 0, vy: 40 }, 0, 10).vy).toBeLessThan(0);
    expect(flyBall({ x: 50, y: 74, vx: 0, vy: 40 }, 0, 10).y).toBeLessThanOrEqual(START_Y);
  });
});

describe("85 flow hoops: bot reasoning", () => {
  it("prefers a ball lined up under the hoop to one off to the side", () => {
    const lined = flightCost({ x: 50, y: 52, vx: 0, vy: -45 }, 0);
    const wide = flightCost({ x: 70, y: 52, vx: 0, vy: -45 }, 0);
    expect(lined).toBeLessThan(wide);
    expect(lined).toBeLessThan(0); // it goes through
    expect(HORIZON).toBeGreaterThan(30);
  });

  it("prices rising past the rim outside the opening as a miss", () => {
    const miss = flightCost({ x: 80, y: 42, vx: 0, vy: -30 }, 0);
    expect(miss).toBeGreaterThan(HOOP_OPEN + 40);
  });

  it("taps the button that pushes the ball toward the middle, at every level", () => {
    for (const level of LEVELS) {
      expect(best(scene({ x: 25, y: 70, vx: 0, vy: 0 }), level)).toBe("left"); // left pushes right
      expect(best(scene({ x: 75, y: 70, vx: 0, vy: 0 }), level)).toBe("right");
    }
  });

  it("does not tap a ball that is already rising through the opening", () => {
    const view = scene({ x: 50, y: 60, vx: 0, vy: -60 });
    for (const level of LEVELS) expect(best(view, level)).toBeNull();
  });

  it("lets a ball at or above the rim sink, and one off to the side right under it", () => {
    for (const level of LEVELS) {
      expect(best(scene({ x: 30, y: 20, vx: 0, vy: 0 }), level)).toBeNull();
      expect(best(scene({ x: 30, y: 36, vx: 0, vy: 0 }), level)).toBeNull();
      expect(best(scene({ x: 70, y: 40, vx: 0, vy: 0 }), level)).toBeNull();
    }
    expect(tapValue(scene({ x: 30, y: 20, vx: 0, vy: 0 }), "left", SKILL[2])).toBeLessThan(0);
  });

  it("taps a ball that has sunk to the bottom", () => {
    for (const level of LEVELS) {
      expect(best(scene({ x: 30, y: START_Y, vx: 0, vy: 0 }), level)).not.toBeNull();
    }
    expect(tapValue(scene(null), "left", SKILL[2])).toBe(0);
  });

  it("knows about the current from medium up, and ignores it at easy", () => {
    const ball = { x: 50, y: 60, vx: 0, vy: -45 };
    const calmWater = scene(ball, 0);
    const flowing = scene(ball, 6);
    expect(tapValue(calmWater, "left", SKILL[1])).toBe(tapValue(flowing, "left", SKILL[1]));
    expect(tapValue(calmWater, "left", SKILL[2])).not.toBe(tapValue(flowing, "left", SKILL[2]));
    expect(tapValue(calmWater, "left", SKILL[3])).not.toBe(tapValue(flowing, "left", SKILL[3]));
  });

  it("plans a second tap at hard: the value is the best follow-up", () => {
    const view = scene({ x: 50, y: 70, vx: 0, vy: 0 });
    const hard = tapValue(view, "left", SKILL[3]);
    const single = tapValue(view, "left", { ...SKILL[3], plan: 1 });
    expect(hard).toBeGreaterThanOrEqual(single - 1e-9);
    expect(COOLDOWN_TICKS).toBeLessThan(SKILL[3].interval);
    expect(BALL_R).toBe(4);
  });
});
