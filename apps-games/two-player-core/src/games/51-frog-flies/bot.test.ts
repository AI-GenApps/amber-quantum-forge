import { describe, expect, it } from "vitest";
import {
  BLOW_TICKS,
  createFrogBot,
  IMPATIENT_TICKS,
  lockLeft,
  NOISE,
  TUNING,
  threatened,
} from "./bot";
import { flyAfter } from "./fly";
import { flyAt, fresh, makeRng, send, wait, withFly, withFrog } from "./helpers.testkit";
import { core, type FrogAction, type FrogFliesView, type FrogState } from "./index";
import { aimAt, createFlyWatch, dodgeTarget } from "./watch";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

const OUT = { phase: "out", len: 20, hold: 0, scored: false } as const;

/** The bot for `seat` plays alone against a rival who wanders and shoots; every pick must be legal. */
const drive = (seat: "p1" | "p2", level: Level, seed: number, steps: number) => {
  const other = seat === "p1" ? "p2" : "p1";
  const bot = createFrogBot();
  const rng = makeRng(seed);
  const ctx = { rng: makeRng(seed + 1) };
  let state = fresh(seed);
  const picked: FrogAction[] = [];
  for (let i = 0; i < steps && state.result === null; i += 1) {
    if (i % 50 === 0) state = send(state, other, { type: "slide", x: 15 + ((i * 7) % 70) });
    if (i % 140 === 0 && core.isLegal(state, other, { type: "shoot" })) {
      state = send(state, other, { type: "shoot" });
    }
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

/** The bot's first action on a state that stays as it is for up to `warmup` steps (it needs time to read the fly). */
const settle = (state: FrogState, level: Level, warmup = 40, seat: "p1" | "p2" = "p1") => {
  const bot = createFrogBot();
  const rng = makeRng(3);
  let now = state;
  for (let i = 0; i <= warmup; i += 1) {
    const action = bot.pick(core.view(now, seat), rng, level);
    if (action !== null) return { action, view: core.view(now, seat), now };
    now = wait(now, 1);
  }
  return { action: null, view: core.view(now, seat), now };
};

describe("51 frog flies: bot legality", () => {
  it("is on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("only sends legal actions at level %s, from either seat", (level) => {
    for (const seat of ["p1", "p2"] as const) {
      const { picked } = drive(seat, level, 10 + level, 3000);
      expect(picked.length).toBeGreaterThan(5);
      expect(picked.some((a) => a.type === "slide")).toBe(true);
    }
  });

  it("only slides inside the 0 to 100 own-frame range", () => {
    for (const level of LEVELS) {
      for (const action of drive("p2", level, 20, 2000).picked) {
        if (action.type === "slide") {
          expect(action.x).toBeGreaterThanOrEqual(0);
          expect(action.x).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it("does nothing once the match is decided", () => {
    const done = { ...fresh(), result: "p1" as const };
    for (const level of LEVELS) {
      expect(createFrogBot().pick(core.view(done, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("is repeatable from the same seed", () => {
    const a = drive("p1", 2, 5, 1500);
    const b = drive("p1", 2, 5, 1500);
    expect(b.picked).toEqual(a.picked);
  });

  it("resets its memory when time runs backwards or reset is called", () => {
    const bot = createFrogBot();
    const rng = makeRng(1);
    const late = { ...fresh(), tick: 500 };
    bot.pick(core.view(late, "p1"), rng, 2);
    expect(() => bot.pick(core.view(fresh(), "p1"), rng, 2)).not.toThrow();
    bot.reset?.();
    expect(() => bot.pick(core.view(fresh(), "p1"), rng, 2)).not.toThrow();
  });
});

describe("51 frog flies: bot levels", () => {
  it("reads later, shoots looser and dodges later at lower levels", () => {
    expect(TUNING[1].delay).toBeGreaterThan(TUNING[2].delay);
    expect(TUNING[2].delay).toBeGreaterThan(TUNING[3].delay);
    expect(TUNING[3].delay).toBeGreaterThanOrEqual(8);
    expect(TUNING[1].tolerance).toBe(12);
    expect(TUNING[2].tolerance).toBe(6);
    expect(TUNING[3].tolerance).toBe(3);
    expect(TUNING[1].dodgeFrom).toBeLessThan(TUNING[2].dodgeFrom);
    expect(TUNING[2].dodgeFrom).toBeLessThan(TUNING[3].dodgeFrom);
    expect(TUNING[2].gap).toBe(72);
    expect([TUNING[1].turnAware, TUNING[2].turnAware, TUNING[3].turnAware]).toEqual([
      false,
      false,
      true,
    ]);
    expect([TUNING[1].punish, TUNING[2].punish, TUNING[3].punish]).toEqual([false, false, true]);
    expect(NOISE[1].noise).toBeGreaterThan(NOISE[2].noise);
    expect(NOISE[2].noise).toBeGreaterThan(NOISE[3].noise);
  });

  it("slides toward a fly and shoots once it is lined up (medium)", () => {
    const lined = withFly(fresh(), flyAt(50, 90));
    expect(settle(lined, 2).action).toEqual({ type: "shoot" });
    const off = settle(withFly(fresh(), flyAt(75, 90)), 2).action;
    expect(off).toEqual({ type: "slide", x: 75 });
  });

  it("aims at where a moving fly will be when the tongue arrives", () => {
    const state = withFly(fresh(), flyAt(30, 100, { vx: 0.4, vy: 0 }));
    const { view } = settle(state, 2, 20);
    const watch = createFlyWatch();
    for (let i = 0; i <= 20; i += 1) watch.observe(core.view(wait(state, i), "p1"), 13);
    const aim = aimAt(view, watch);
    expect(aim).not.toBeNull();
    const there = flyAfter(
      { x: view.fly.x, y: view.fly.y, vx: view.fly.vx, vy: view.fly.vy },
      aim?.ticks ?? 0,
    );
    expect(aim?.x).toBeCloseTo(there.x, 0);
    expect(aim?.x).toBeGreaterThan(view.fly.x);
  });

  it("waits to see the fly after it respawns, and has no aim before it has seen one", () => {
    const watch = createFlyWatch();
    const gone = core.view(withFly(fresh(), flyAt(50, 80, { respawn: 10 })), "p1");
    watch.observe(gone, 13);
    expect(aimAt(gone, watch)).toBeNull();
    const back = core.view(withFly(fresh(), flyAt(50, 80)), "p1");
    watch.observe({ ...back, tick: 20 }, 13);
    expect(watch.seen()).toBeNull();
    watch.observe({ ...back, tick: 40 }, 13);
    expect(watch.seen()?.tick).toBe(20);
  });

  it("notices a turn in the delayed samples but not a bounce", () => {
    const watch = createFlyWatch();
    const base = core.view(withFly(fresh(), flyAt(50, 80, { vx: 0.4 })), "p1");
    const at = (tick: number, x: number, vx: number): FrogFliesView => ({
      ...base,
      tick,
      fly: { ...base.fly, x, vx },
    });
    watch.observe(at(0, 50, 0.4), 8);
    watch.observe(at(8, 53.2, 0.4), 8);
    expect(watch.turnedAt()).toBe(0);
    watch.observe(at(10, 54, -0.4), 8);
    watch.observe(at(12, 53.2, -0.4), 8);
    watch.observe(at(20, 50, -0.4), 8);
    expect(watch.turnedAt()).toBe(10);
    // straight flight into the edge of the box bounces: that is not a turn
    const bounce = createFlyWatch();
    bounce.observe(at(0, 89.6, 0.4), 0);
    bounce.observe(at(1, 90, 0.4), 0);
    bounce.observe(at(2, 90, -0.4), 0);
    expect(bounce.turnedAt()).toBe(0);
    // the same tick twice adds nothing, and time running backwards starts over
    bounce.observe(at(2, 90, -0.4), 0);
    bounce.observe(at(1, 90, 0.4), 0);
    expect(bounce.seen()?.tick).toBe(1);
  });

  it("holds a hard shot while the fly may turn, and takes it once impatient; medium does not wait", () => {
    const firstShot = (level: Level): number => {
      const bot = createFrogBot();
      const rng = makeRng(1);
      const ctx = { rng: makeRng(2) };
      let state = withFly(fresh(), flyAt(85, 70));
      for (let i = 0; i < 400; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, level);
        if (action?.type === "shoot") return i;
        if (action !== null) state = send(state, "p1", action);
        state = core.step?.(state, ctx) ?? state;
      }
      return -1;
    };
    const medium = firstShot(2);
    const hard = firstShot(3);
    expect(medium).toBeGreaterThan(30);
    expect(medium).toBeLessThan(80);
    expect(hard).toBeGreaterThan(IMPATIENT_TICKS - 5);
    expect(hard).toBeLessThan(IMPATIENT_TICKS + 20);
  });
});

describe("51 frog flies: dodging and punishing", () => {
  it("lists a tongue on course for the frog as a threat, and only that", () => {
    const base = withFrog(fresh(), "p2", { tongue: { ...OUT, len: 100 } });
    const view = core.view(base, "p1");
    expect(threatened(view, 70)).toBe(true);
    expect(threatened(view, 12)).toBe(false);
    expect(threatened(core.view(withFrog(base, "p2", { x: 80 }), "p1"), 70)).toBe(false);
    expect(
      threatened(
        core.view(withFrog(base, "p2", { tongue: { ...OUT, phase: "idle", len: 0 } }), "p1"),
        70,
      ),
    ).toBe(false);
  });

  it("picks the free side of a tongue", () => {
    expect(dodgeTarget(50, 50)).toBe(34);
    expect(dodgeTarget(60, 50)).toBe(66);
    expect(dodgeTarget(50, 88)).toBe(72);
    expect(dodgeTarget(50, 12)).toBe(28);
    expect(dodgeTarget(40, 60)).toBe(44);
  });

  it("slides out of the line of a rival tongue (medium and hard)", () => {
    const state = withFrog(withFly(fresh(), flyAt(10, 30)), "p2", { tongue: { ...OUT, len: 100 } });
    for (const level of [2, 3] as const) {
      const bot = createFrogBot();
      const action = bot.pick(core.view(state, "p1"), makeRng(1), level);
      expect(action?.type).toBe("slide");
      if (action?.type === "slide") expect(Math.abs(action.x - 50)).toBeGreaterThanOrEqual(15);
    }
  });

  it("does not shoot or chase the fly while a tongue is on its way", () => {
    const state = withFrog(withFly(fresh(), flyAt(50, 90)), "p2", { tongue: { ...OUT, len: 100 } });
    const picks = settle(state, 2, 0).action;
    expect(picks?.type).not.toBe("shoot");
  });

  it("measures how long a frog stays locked out", () => {
    const view = core.view(fresh(), "p1");
    expect(lockLeft(view.rival)).toBe(0);
    const out = core.view(withFrog(fresh(), "p2", { tongue: { ...OUT, len: 0 } }), "p1").rival;
    expect(lockLeft(out)).toBeCloseTo(56 + 9 + 42, 6);
    const hold = core.view(
      withFrog(fresh(), "p2", { tongue: { phase: "hold", len: 140, hold: 4, scored: false } }),
      "p1",
    ).rival;
    expect(lockLeft(hold)).toBeCloseTo(4 + 42, 6);
    const back = core.view(
      withFrog(fresh(), "p2", { tongue: { phase: "back", len: 70, hold: 0, scored: false } }),
      "p1",
    ).rival;
    expect(lockLeft(back)).toBeCloseTo(21, 6);
    const stunned = core.view(withFrog(fresh(), "p2", { stun: 50 }), "p1").rival;
    expect(lockLeft(stunned)).toBe(50);
  });

  it("hard slides to a locked-out rival and shoots it; medium does not", () => {
    const locked = withFrog(withFly(fresh(), flyAt(10, 30, { respawn: 400 })), "p2", {
      x: 70,
      targetX: 70,
      tongue: { ...OUT, len: 20 },
    });
    expect(BLOW_TICKS).toBe(56);
    const hard = createFrogBot();
    const slide = hard.pick(core.view(locked, "p1"), makeRng(1), 3);
    expect(slide).toEqual({ type: "slide", x: 70 });
    const there = withFrog(locked, "p1", { x: 70, targetX: 70 });
    // the tip of seat 2 must not threaten: it sits on the same line, so the bot is dodging instead
    const near = withFrog(there, "p2", { tongue: { ...OUT, len: 0 } });
    const aligned = createFrogBot().pick(
      core.view(withFrog(near, "p1", { x: 70 }), "p1"),
      makeRng(1),
      3,
    );
    expect(aligned).toEqual({ type: "shoot" });
    const medium = createFrogBot().pick(core.view(locked, "p1"), makeRng(1), 2);
    expect(medium).toBeNull();
  });
});
