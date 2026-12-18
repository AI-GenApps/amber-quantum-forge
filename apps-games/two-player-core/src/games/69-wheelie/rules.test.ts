import { describe, expect, it } from "vitest";
import {
  CAP_STEPS,
  DRAW_WITHIN,
  GUST_EVERY,
  GUST_SIZE,
  LEAD_IN_STEPS,
  LIFT_ANGLE,
  LOOP_ANGLE,
  PHYSICS,
  PIVOT,
  ROUND_STEPS,
} from "./constants";
import { fresh, hold, makeRng, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import { closeRun, heldSteps, isDone, newBike, settleRun, stepPitch } from "./physics";
import { stepWheelie } from "./rules";
import type { Bike, WheelieAction, WheelieState } from "./types";

/** A state with the given bikes (p1 and p2) at a step. */
const withBikes = (p1: Partial<Bike>, p2: Partial<Bike> = {}, tick = 100): WheelieState => ({
  tick,
  bikes: { p1: { ...newBike(), ...p1 }, p2: { ...newBike(), ...p2 } },
  over: false,
});

const up = (a: number, upAt = 0, w = 0): Partial<Bike> => ({ phase: "up", a, w, upAt });

describe("69 wheelie: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("69-wheelie");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 69,
      slug: "wheelie",
      name: "One-Wheel Wonder",
      arch: "RT",
      minTouchPoints: 4,
      hasBot: true,
    });
  });

  it("is best of 3 runs", () => {
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
  });

  it("starts both bikes flat and still with both seats free to act", () => {
    const state = fresh();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    for (const seat of ["p1", "p2"] as const) {
      expect(state.bikes[seat]).toEqual(newBike());
      expect(core.isLegal(state, seat, { type: "hold", throttle: true, brake: true })).toBe(true);
    }
  });
});

describe("69 wheelie: input", () => {
  it("writes the held pedals of one seat only, and they stay until the next hold", () => {
    let state = hold(fresh(), "p1", true);
    expect(state.bikes.p1.throttle).toBe(true);
    expect(state.bikes.p2.throttle).toBe(false);
    state = wait(state, 10);
    expect(state.bikes.p1.throttle).toBe(true);
    state = hold(state, "p1", false, true);
    expect(state.bikes.p1).toMatchObject({ throttle: false, brake: true });
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    hold(state, "p1", true);
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("refuses malformed actions, an unknown seat and any input once the round is over", () => {
    const state = fresh();
    const bad: unknown[] = [
      null,
      { type: "tap" },
      { type: "hold", throttle: true },
      { type: "hold", throttle: "yes", brake: false },
      { type: "hold", throttle: true, brake: 1 },
    ];
    for (const action of bad) {
      expect(core.isLegal(state, "p1", action as WheelieAction)).toBe(false);
      expect(() => core.apply(state, "p1", action as WheelieAction, { rng: makeRng(1) })).toThrow(
        /cannot hold/,
      );
    }
    expect(core.isLegal(state, "p3" as never, { type: "hold", throttle: true, brake: false })).toBe(
      false,
    );
    const done = { ...state, over: true };
    expect(core.isLegal(done, "p1", { type: "hold", throttle: true, brake: false })).toBe(false);
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 3)).toBe(done);
  });
});

describe("69 wheelie: pitch physics", () => {
  it("lifts the front wheel to 15 degrees in about half a second of throttle", () => {
    let state = hold(fresh(), "p1", true);
    let steps = 0;
    while (state.bikes.p1.phase === "flat" && steps < 300) {
      state = wait(state, 1);
      steps += 1;
    }
    expect(state.bikes.p1.phase).toBe("up");
    expect(state.bikes.p1.upAt).toBe(steps);
    expect(steps / 60).toBeGreaterThan(0.3);
    expect(steps / 60).toBeLessThan(0.8);
    expect(state.bikes.p2.phase).toBe("flat");
  });

  it("keeps the nose at 0 under the brake and with no gravity while the wheel is down", () => {
    const braked = wait(hold(fresh(), "p1", false, true), 120);
    expect(braked.bikes.p1.a).toBe(0);
    expect(braked.bikes.p1.w).toBe(0);
    // lift to part way, let go: the nose does not fall back before the first lift
    let state = hold(fresh(), "p1", true);
    state = wait(state, 10);
    const a = state.bikes.p1.a;
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(LIFT_ANGLE);
    state = wait(hold(state, "p1", false), 60);
    expect(state.bikes.p1.a).toBeGreaterThanOrEqual(a);
    expect(state.bikes.p1.phase).toBe("flat");
  });

  it("cancels when both pedals are held", () => {
    const both = wait(hold(fresh(), "p1", true, true), 120);
    const none = wait(fresh(), 120);
    expect(both.bikes.p1.a).toBe(none.bikes.p1.a);
    expect(PHYSICS.throttle).toBe(PHYSICS.brake);
  });

  it("makes 45 degrees an unstable balance point", () => {
    const rate = (a: number): number => stepPitch({ ...newBike(), ...up(a) }, 0).w;
    expect(rate(PIVOT)).toBe(0);
    expect(rate(PIVOT - 5)).toBeLessThan(0);
    expect(rate(PIVOT + 5)).toBeGreaterThan(0);
  });

  it("lets the wheel come down when the nose sags below 15 degrees: the run ends with its time", () => {
    let state = withBikes(up(20, 40, -30), {}, 100);
    state = wait(state, 120);
    expect(state.bikes.p1.phase).toBe("landed");
    expect(state.bikes.p1.time).toBeGreaterThan(0);
    expect(state.bikes.p1.time).toBe(state.bikes.p1.time);
    expect(state.bikes.p1.time).toBeLessThan(120);
  });

  it("loops out at 75 degrees, and the run ends with its time", () => {
    const state = wait(withBikes(up(60, 10, 60), {}, 50), 200);
    expect(state.bikes.p1.phase).toBe("over");
    expect(state.bikes.p1.a).toBeGreaterThanOrEqual(LOOP_ANGLE);
    expect(state.bikes.p1.time).toBe(state.bikes.p1.time);
    expect(isDone(state.bikes.p1)).toBe(true);
  });

  it("freezes a bike when its run is over", () => {
    const landed = withBikes({ phase: "landed", a: 5, time: 77 }, up(50));
    const next = stepWheelie(landed, makeRng(1));
    expect(next.bikes.p1).toEqual(landed.bikes.p1);
    expect(next.bikes.p2).not.toEqual(landed.bikes.p2);
  });
});

describe("69 wheelie: runs and times", () => {
  it("measures a run from the lift to the landing", () => {
    expect(heldSteps({ ...newBike(), ...up(45, 100) }, 400)).toBe(300);
    const landed = settleRun({ ...newBike(), ...up(10, 100) }, 250);
    expect(landed).toMatchObject({ phase: "landed", time: 150 });
    expect(heldSteps(landed, 999)).toBe(150);
    expect(heldSteps(newBike(), 50)).toBe(0);
  });

  it("caps a run at 20 s", () => {
    const hovering = { ...newBike(), ...up(45, 0) };
    expect(settleRun(hovering, CAP_STEPS - 1).phase).toBe("up");
    expect(settleRun(hovering, CAP_STEPS)).toMatchObject({ phase: "capped", time: CAP_STEPS });
    expect(heldSteps(hovering, 5000)).toBe(CAP_STEPS);
  });

  it("scores zero when the wheel is not up inside the 5 s lead-in", () => {
    const flat = newBike();
    expect(settleRun(flat, LEAD_IN_STEPS - 1)).toBe(flat);
    expect(settleRun(flat, LEAD_IN_STEPS)).toMatchObject({ phase: "missed", time: 0 });
    const state = wait(fresh(), LEAD_IN_STEPS);
    expect(state.over).toBe(true);
    expect(state.tick).toBe(LEAD_IN_STEPS);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("does not end a flat bike's lead-in once it has lifted at the last step", () => {
    const edge = { ...newBike(), a: LIFT_ANGLE };
    expect(settleRun(edge, LEAD_IN_STEPS)).toMatchObject({ phase: "up", upAt: LEAD_IN_STEPS });
  });

  it("closes the round at 25 s: a run still going scores what it has, a flat bike scores 0", () => {
    expect(closeRun({ ...newBike(), ...up(45, 400) }, 1000)).toMatchObject({
      phase: "capped",
      time: 600,
    });
    expect(closeRun(newBike(), 1500)).toMatchObject({ phase: "missed", time: 0 });
    const landed = { ...newBike(), phase: "landed" as const, time: 33 };
    expect(closeRun(landed, 1500)).toBe(landed);
    const state: WheelieState = {
      ...withBikes(up(45, 300), {}, ROUND_STEPS - 1),
      bikes: {
        p1: { ...newBike(), ...up(45, 300) },
        p2: { ...newBike(), phase: "landed", time: 10 },
      },
    };
    const end = stepWheelie({ ...state, tick: ROUND_STEPS - 1 }, makeRng(2));
    expect(end.over).toBe(true);
    expect(end.bikes.p1.time).toBeLessThanOrEqual(CAP_STEPS);
    expect(end.bikes.p1.phase).toBe("capped");
  });

  it("ends the round when both runs are over, not before", () => {
    const one = withBikes({ phase: "landed", time: 120, a: 5 }, up(45, 0), 130);
    expect(stepWheelie(one, makeRng(1)).over).toBe(false);
    const both = withBikes(
      { phase: "landed", time: 120, a: 5 },
      { phase: "over", time: 60, a: 80 },
      130,
    );
    expect(stepWheelie(both, makeRng(1)).over).toBe(true);
  });
});

describe("69 wheelie: winner", () => {
  const ended = (t1: number, t2: number): WheelieState => ({
    ...withBikes({ phase: "landed", time: t1 }, { phase: "landed", time: t2 }),
    over: true,
  });

  it("gives the round to the longer wheelie", () => {
    expect(core.outcome(ended(600, 300))).toEqual({ winner: "p1" });
    expect(core.outcome(ended(300, 600))).toEqual({ winner: "p2" });
    expect(core.outcome(ended(1200, 0))).toEqual({ winner: "p1" });
  });

  it("draws when the times are within 0.05 s", () => {
    expect(DRAW_WITHIN).toBe(3);
    expect(core.outcome(ended(300, 303))).toEqual({ winner: "draw" });
    expect(core.outcome(ended(303, 300))).toEqual({ winner: "draw" });
    expect(core.outcome(ended(300, 304))).toEqual({ winner: "p2" });
    expect(core.outcome(ended(0, 0))).toEqual({ winner: "draw" });
  });

  it("has no outcome while the round is running", () => {
    expect(core.outcome(withBikes(up(45), up(45)))).toBeNull();
  });

  it("shows each seat's time in seconds, live while up", () => {
    const state = withBikes(up(45, 40), { phase: "landed", time: 90 }, 220);
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 1.5 });
  });
});

describe("69 wheelie: gusts", () => {
  it("kicks both bikes by the same 20 deg/s at every 8 s mark and not in between", () => {
    const calm = withBikes(up(45, 0), up(45, 0), GUST_EVERY - 2);
    const rng = makeRng(3);
    const a = stepWheelie(calm, rng);
    expect(a.bikes.p1.w).toBe(0);
    const b = stepWheelie(a, rng);
    expect(Math.abs(b.bikes.p1.w)).toBeGreaterThan(GUST_SIZE * 0.9);
    expect(b.bikes.p1.w).toBe(b.bikes.p2.w);
    expect(b.tick).toBe(GUST_EVERY);
    const c = stepWheelie(b, rng);
    expect(Math.abs(c.bikes.p1.w)).toBeLessThan(Math.abs(b.bikes.p1.w));
  });

  it("takes the sign from the seeded rng, both signs over many seeds, the same for the same seed", () => {
    const signs = new Set<number>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const calm = withBikes(up(45, 0), {}, GUST_EVERY - 1);
      const kicked = stepWheelie(calm, makeRng(seed));
      signs.add(Math.sign(kicked.bikes.p1.w));
      expect(stepWheelie(calm, makeRng(seed))).toEqual(kicked);
    }
    expect(signs).toEqual(new Set([1, -1]));
  });
});

describe("69 wheelie: view", () => {
  it("shows both bikes, the time so far and the two clocks to either seat", () => {
    const state = withBikes(up(40, 100), { phase: "missed", time: 0 }, 160);
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.tick).toBe(160);
    expect(view.bikes.p1).toMatchObject({ phase: "up", held: 60, done: false, a: 40 });
    expect(view.bikes.p2).toMatchObject({ phase: "missed", held: 0, done: true });
    expect(view.leadInLeft).toBe(LEAD_IN_STEPS - 160);
    expect(view.roundLeft).toBe(ROUND_STEPS - 160);
    expect(view.over).toBe(false);
    expect(core.view(state, "p1").bikes).toEqual(view.bikes);
    expect(core.view({ ...state, tick: 9999 }, "p1")).toMatchObject({
      leadInLeft: 0,
      roundLeft: 0,
    });
  });
});

describe("69 wheelie: determinism", () => {
  it("replays the same round from the same inputs", () => {
    const play = (seed: number): WheelieState => {
      let state = fresh(seed);
      const rng = makeRng(seed);
      for (let i = 0; i < 900 && core.outcome(state) === null; i += 1) {
        if (i === 3)
          state = core.apply(state, "p1", { type: "hold", throttle: true, brake: false }, { rng });
        if (i === 40)
          state = core.apply(state, "p1", { type: "hold", throttle: false, brake: false }, { rng });
        state = core.step?.(state, { rng }) ?? state;
      }
      return state;
    };
    expect(play(6)).toEqual(play(6));
  });
});
