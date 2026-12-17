import { describe, expect, it } from "vitest";
import { calm, fresh, toss, wait } from "./helpers.testkit";
import { angularDistance, core, landingAngle, metadata, obstaclesFor, omegaOf } from "./index";
import { flipInterval, unit } from "./plan";
import type { Blade, KnifeState } from "./types";

/** Throws once from `seat` into a calm log and returns the state when the blade has landed. */
const throwAndLand = (state: KnifeState, seat: "p1" | "p2" = "p1"): KnifeState =>
  wait(toss(state, seat), 7);

describe("30 knife toss: metadata and setup", () => {
  it("exports the id, kind, match setup and catalog metadata", () => {
    expect(core.id).toBe("30-knife-toss");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 30,
      slug: "knife-toss",
      name: "Knife Toss",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts with 7 blades each, 3 obstacle blades and no points", () => {
    const state = fresh();
    expect(state.hand).toEqual({ p1: 7, p2: 7 });
    expect(state.blades).toHaveLength(3);
    expect(state.blades.every((blade) => blade.owner === null)).toBe(true);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("seeds the obstacles: same seed same log, another seed another log", () => {
    expect(fresh(4).blades).toEqual(fresh(4).blades);
    expect(fresh(4).blades).not.toEqual(fresh(5).blades);
  });

  it("keeps obstacles at least 22 degrees apart on every log", () => {
    for (let plan = 1; plan <= 40; plan += 1) {
      for (let stage = 0; stage < 40; stage += 1) {
        const blades = obstaclesFor(plan * 7919, stage);
        expect(blades).toHaveLength(3);
        for (const [i, a] of blades.entries()) {
          for (const b of blades.slice(i + 1)) {
            expect(angularDistance(a.angle, b.angle)).toBeGreaterThanOrEqual(22);
          }
        }
      }
    }
  });

  it("draws the seeded numbers from a pure function", () => {
    expect(unit(5, 1, 2)).toBe(unit(5, 1, 2));
    expect(unit(5, 1, 2)).not.toBe(unit(5, 1, 3));
    for (let i = 0; i < 200; i += 1) {
      const value = unit(77, i, i * 3);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const gap = flipInterval(77, i);
      expect(gap).toBeGreaterThanOrEqual(180);
      expect(gap).toBeLessThanOrEqual(300);
    }
  });
});

describe("30 knife toss: throwing", () => {
  it("takes a blade from the hand and lands it 7 steps later", () => {
    const thrown = toss(calm(fresh()), "p1");
    expect(thrown.hand).toEqual({ p1: 6, p2: 7 });
    expect(thrown.flying).toEqual([{ seat: "p1", lands: 7 }]);
    expect(wait(thrown, 6).flying).toHaveLength(1);
    const landed = wait(thrown, 7);
    expect(landed.flying).toHaveLength(0);
    expect(landed.blades).toHaveLength(1);
  });

  it("sticks the blade at the angle that faces the thrower when it lands", () => {
    const one = throwAndLand(calm(fresh()), "p1");
    expect(one.blades[0]?.owner).toBe("p1");
    expect(one.blades[0]?.angle).toBeCloseTo(landingAngle("p1", one.angle), 9);
    const two = throwAndLand(calm(fresh()), "p2");
    expect(two.blades[0]?.angle).toBeCloseTo(landingAngle("p2", two.angle), 9);
    expect(angularDistance(one.blades[0]?.angle ?? 0, 270 - one.angle)).toBeCloseTo(0, 9);
    expect(angularDistance(two.blades[0]?.angle ?? 0, 90 - two.angle)).toBeCloseTo(0, 9);
  });

  it("scores one point for a stick and shows it on the dots", () => {
    const state = throwAndLand(calm(fresh()));
    expect(state.points).toEqual({ p1: 1, p2: 0 });
    expect(state.stuck).toEqual({ p1: 1, p2: 0 });
    expect(state.lost).toEqual({ p1: 0, p2: 0 });
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("makes the thrower lead the spin: a faster log lands the blade elsewhere", () => {
    const slow = throwAndLand(calm(fresh()));
    const fast = throwAndLand({ ...calm(fresh()), points: { p1: 10, p2: 0 } });
    expect(angularDistance(slow.blades[0]?.angle ?? 0, fast.blades[0]?.angle ?? 0)).toBeGreaterThan(
      5,
    );
  });

  it("allows one throw per seat every 0.2 s", () => {
    let state = calm(fresh());
    state = toss(state, "p1");
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "throw" })).toBe(true);
    state = wait(state, 11);
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(false);
    expect(core.view(state, "p1").cooldown).toBe(1);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", { type: "throw" })).toBe(true);
    expect(core.view(state, "p1").cooldown).toBe(0);
  });

  it("refuses a throw with no blade in hand, after the win and with a malformed action", () => {
    const empty = { ...fresh(), hand: { p1: 0, p2: 7 } };
    expect(core.isLegal(empty, "p1", { type: "throw" })).toBe(false);
    expect(core.isLegal(empty, "p2", { type: "throw" })).toBe(true);
    expect(core.legalActions?.(empty, "p1")).toEqual([]);
    expect(core.legalActions?.(empty, "p2")).toEqual([{ type: "throw" }]);
    const over = { ...fresh(), winner: "p1" as const };
    expect(core.isLegal(over, "p1", { type: "throw" })).toBe(false);
    expect(core.isLegal(fresh(), "p1", { type: "stab" } as never)).toBe(false);
    expect(core.isLegal(fresh(), "p1", null as never)).toBe(false);
    expect(core.isLegal(fresh(), "p3" as never, { type: "throw" })).toBe(false);
  });

  it("does not change the previous state", () => {
    const state = calm(fresh());
    const frozen = JSON.stringify(state);
    wait(toss(state, "p1"), 10);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("30 knife toss: clashes", () => {
  const landedAt = (): number => throwAndLand(calm(fresh())).blades[0]?.angle ?? 0;
  const withBlade = (angle: number, owner: Blade["owner"] = "p2"): KnifeState => ({
    ...calm(fresh()),
    blades: [{ angle, owner }],
    points: { p1: 3, p2: 0 },
  });

  it("loses the blade and one point when it lands within 22 degrees of another blade", () => {
    const spot = landedAt();
    for (const offset of [0, 10, -21]) {
      const clash = throwAndLand(withBlade(spot + offset));
      expect(clash.blades).toHaveLength(1);
      expect(clash.points.p1).toBe(2);
      expect(clash.lost.p1).toBe(1);
      expect(clash.stuck.p1).toBe(0);
    }
  });

  it("sticks the blade at 23 degrees from another and clashes with an obstacle too", () => {
    const spot = landedAt();
    expect(throwAndLand(withBlade(spot + 23)).blades).toHaveLength(2);
    expect(throwAndLand(withBlade(spot - 23)).points.p1).toBe(4);
    const obstacle = throwAndLand(withBlade(spot + 5, null));
    expect(obstacle.points.p1).toBe(2);
  });

  it("never takes the points below zero", () => {
    const spot = landedAt();
    const clash = throwAndLand({ ...withBlade(spot), points: { p1: 0, p2: 0 } });
    expect(clash.points.p1).toBe(0);
    expect(clash.lost.p1).toBe(1);
  });

  it("lands two blades in the order they were thrown, so the later one can clash", () => {
    let state = calm(fresh());
    state = toss(state, "p1");
    state = toss(state, "p2");
    state = wait(state, 7);
    // the two seats face opposite ends of the log, so both stick
    expect(state.blades).toHaveLength(2);
    expect(state.points).toEqual({ p1: 1, p2: 1 });
  });
});

describe("30 knife toss: stages", () => {
  const spread = (count: number): Blade[] =>
    Array.from({ length: count }, (_, i) => ({ angle: 30 + i * 30, owner: "p2" as const }));

  it("splits the log when 8 thrown blades are stuck, keeping points", () => {
    const spot = throwAndLand(calm(fresh())).blades[0]?.angle ?? 0;
    const blades = spread(7).filter((blade) => angularDistance(blade.angle, spot) >= 30);
    expect(blades.length).toBe(7);
    const state: KnifeState = {
      ...calm(fresh()),
      blades,
      points: { p1: 4, p2: 6 },
      stuck: { p1: 0, p2: 7 },
      hand: { p1: 7, p2: 0 },
    };
    const next = wait(toss(state, "p1"), 7);
    expect(next.stage).toBe(1);
    expect(next.blades).toHaveLength(3);
    expect(next.blades.every((blade) => blade.owner === null)).toBe(true);
    expect(next.hand).toEqual({ p1: 7, p2: 7 });
    expect(next.stuck).toEqual({ p1: 0, p2: 0 });
    expect(next.points).toEqual({ p1: 5, p2: 6 });
    expect(next.flying).toEqual([]);
  });

  it("removes blades still in the air when the log splits", () => {
    const spot = throwAndLand(calm(fresh())).blades[0]?.angle ?? 0;
    const blades = spread(7).filter((blade) => angularDistance(blade.angle, spot) >= 30);
    const state: KnifeState = { ...calm(fresh()), blades, hand: { p1: 7, p2: 7 } };
    let next = toss(state, "p1");
    next = wait(toss(next, "p2"), 1); // p2's blade is still flying when p1's lands
    next = wait(next, 6);
    expect(next.stage).toBe(1);
    expect(next.flying).toEqual([]);
  });

  it("splits when both seats have no blade left in hand", () => {
    const state: KnifeState = {
      ...calm(fresh()),
      hand: { p1: 0, p2: 0 },
      points: { p1: 2, p2: 1 },
    };
    const next = wait(state, 1);
    expect(next.stage).toBe(1);
    expect(next.hand).toEqual({ p1: 7, p2: 7 });
    expect(next.points).toEqual({ p1: 2, p2: 1 });
    const waiting = wait({ ...state, hand: { p1: 0, p2: 3 } }, 5);
    expect(waiting.stage).toBe(0);
  });

  it("gives every log its own seeded obstacles", () => {
    const first = fresh().blades;
    const second = wait({ ...calm(fresh()), blades: first, hand: { p1: 0, p2: 0 } }, 1).blades;
    expect(second).toEqual(obstaclesFor(fresh().plan, 1));
    expect(second).not.toEqual(first);
  });
});

describe("30 knife toss: the turning log", () => {
  it("turns at 110 degrees a second, 180 once the leader has 10 points", () => {
    const state = { ...fresh(), flipAt: 1_000_000 };
    expect(omegaOf(state)).toBe(110);
    expect(wait(state, 60).angle).toBeCloseTo(110, 5);
    expect(omegaOf({ ...state, points: { p1: 9, p2: 9 } })).toBe(110);
    expect(omegaOf({ ...state, points: { p1: 0, p2: 10 } })).toBe(180);
  });

  it("eases through zero over half a second and flips the direction every 3 to 5 seconds", () => {
    let state = { ...fresh(), flipAt: 10 };
    state = wait(state, 10);
    expect(state.easeStart).toBe(10);
    state = wait(state, 15);
    expect(Math.abs(omegaOf(state))).toBeLessThan(1);
    state = wait(state, 15);
    expect(state.heading).toBe(-1);
    expect(state.easeStart).toBeNull();
    expect(omegaOf(state)).toBe(-110);
    expect(state.flipIndex).toBe(1);
    expect(state.flipAt - state.tick).toBeGreaterThanOrEqual(180);
    expect(state.flipAt - state.tick).toBeLessThanOrEqual(300);
  });

  it("flips at the same steps whatever the players do", () => {
    const quiet = wait(fresh(7), 1500);
    let busy = fresh(7);
    for (let i = 0; i < 1500; i += 1) {
      if (i === 100 || i === 400) busy = toss(busy, i === 100 ? "p1" : "p2");
      busy = wait(busy, 1);
    }
    expect(busy.points.p1 + busy.points.p2).toBeLessThan(10);
    expect(busy.angle).toBeCloseTo(quiet.angle, 9);
    expect(busy.heading).toBe(quiet.heading);
    expect(busy.flipAt).toBe(quiet.flipAt);
    expect(busy.flipIndex).toBeGreaterThanOrEqual(2);
  });

  it("keeps the angle between 0 and 360", () => {
    const state = wait({ ...fresh(), heading: -1, flipAt: 1_000_000 }, 300);
    expect(state.angle).toBeGreaterThanOrEqual(0);
    expect(state.angle).toBeLessThan(360);
  });
});

describe("30 knife toss: winning and the guard", () => {
  it("gives the round to the first seat to 20 points", () => {
    const state = throwAndLand({ ...calm(fresh()), points: { p1: 19, p2: 12 } });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(wait(state, 20)).toEqual(state);
    const second = throwAndLand({ ...calm(fresh()), points: { p1: 3, p2: 19 } }, "p2");
    expect(core.outcome(second)).toEqual({ winner: "p2" });
  });

  it("gives the round to the seat whose 20th blade lands first, and lands blades in throw order", () => {
    for (const first of ["p1", "p2"] as const) {
      const second = first === "p1" ? "p2" : "p1";
      let state: KnifeState = { ...calm(fresh()), points: { p1: 19, p2: 19 } };
      state = toss(state, first);
      state = wait(state, 1);
      state = toss(state, second);
      state = wait(state, 8);
      expect(core.outcome(state)).toEqual({ winner: first });
    }
  });

  it("does not win on a clash", () => {
    const spot = throwAndLand(calm(fresh())).blades[0]?.angle ?? 0;
    const state: KnifeState = {
      ...calm(fresh()),
      blades: [{ angle: spot, owner: "p2" }],
      points: { p1: 19, p2: 0 },
    };
    const next = wait(toss(state, "p1"), 7);
    expect(next.points.p1).toBe(18);
    expect(core.outcome(next)).toBeNull();
  });

  it("gives the lead to the leader after 120 s", () => {
    const base = { ...calm(fresh()), points: { p1: 4, p2: 7 }, tick: 7199 };
    expect(core.outcome(base)).toBeNull();
    expect(core.outcome(wait(base, 1))).toEqual({ winner: "p2" });
    const other = { ...base, points: { p1: 8, p2: 7 } };
    expect(core.outcome(wait(other, 1))).toEqual({ winner: "p1" });
  });

  it("goes to sudden death on level points: the next stuck blade wins", () => {
    const level = { ...calm(fresh()), points: { p1: 5, p2: 5 }, tick: 7199, flipAt: 1_000_000 };
    const dead = wait(level, 1);
    expect(dead.suddenDeath).toBe(true);
    expect(core.outcome(dead)).toBeNull();
    expect(core.view(dead, "p1").suddenDeath).toBe(true);
    const done = wait(toss(dead, "p2"), 7);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
    // a clash does not end it
    const spot = done.blades.at(-1)?.angle ?? 0;
    const clash = wait(toss({ ...dead, blades: [{ angle: spot, owner: null }] }, "p2"), 7);
    expect(core.outcome(clash)).toBeNull();
  });
});

describe("30 knife toss: views", () => {
  it("shows the log, the blades, the dots and the points to both seats alike", () => {
    let state = throwAndLand(calm(fresh()));
    state = toss(state, "p2");
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.you).toBe("p1");
    expect(one.blades).toEqual(state.blades);
    expect(one.flying).toEqual([{ seat: "p2", lands: state.tick + 7 }]);
    expect(one.hand).toEqual({ p1: 6, p2: 6 });
    expect(one.points).toEqual({ p1: 1, p2: 0 });
    expect({ ...one, you: "p2", cooldown: 0 }).toEqual({ ...two, cooldown: 0 });
    expect(one.omega).toBe(omegaOf(state));
    expect(Object.keys(one)).not.toContain("plan");
    expect(Object.keys(one)).not.toContain("flipAt");
  });
});
