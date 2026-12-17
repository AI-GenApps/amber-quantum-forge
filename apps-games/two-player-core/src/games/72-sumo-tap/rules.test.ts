import { describe, expect, it } from "vitest";
import { fresh, mash, tap, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import {
  applyTap,
  BOUT_CAP,
  POWER_WINDOW,
  powerOf,
  RING_EDGE,
  type SumoState,
  stepSumo,
  TAP_GAP,
} from "./rules";

/** Plays both seats at fixed gaps for `steps` steps; the gap of a seat is 0 when it never taps. */
const duel = (state: SumoState, gap1: number, gap2: number, steps: number): SumoState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    if (gap1 > 0 && i % gap1 === 0 && core.isLegal(next, "p1", { type: "tap" }))
      next = tap(next, "p1");
    if (gap2 > 0 && i % gap2 === 0 && core.isLegal(next, "p2", { type: "tap" }))
      next = tap(next, "p2");
    next = wait(next, 1);
  }
  return next;
};

describe("72 sumo tap: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("72-sumo-tap");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 72,
      slug: "sumo-tap",
      name: "Sumo Tap",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("uses the default match: first to 3 bouts, at most 5", () => {
    expect(core.match).toEqual({});
  });

  it("starts locked on the centre mark with both seats free to tap", () => {
    const state = fresh();
    expect(state.position).toBe(0);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("72 sumo tap: push power", () => {
  it("counts accepted taps in the last 30 steps, at most 15", () => {
    const state = mash(fresh(), "p1", 40);
    expect(powerOf(state, "p1")).toBe(POWER_WINDOW / TAP_GAP);
    expect(powerOf(state, "p2")).toBe(0);
  });

  it("lets a tap age out of the span after half a second", () => {
    let state = tap(fresh(), "p1");
    state = wait(state, POWER_WINDOW);
    expect(powerOf(state, "p1")).toBe(1);
    state = wait(state, 1);
    expect(powerOf(state, "p1")).toBe(0);
  });

  it("moves the position by the difference of the two powers, toward the weaker seat", () => {
    let state = tap(tap(fresh(), "p1"), "p2");
    state = wait(state, 1);
    expect(state.position).toBe(0);
    state = tap(wait(state, 1), "p1");
    state = wait(state, 1);
    // p1 has two taps in the span, p2 one: net push of one on this step
    expect(state.position).toBe(0 + 0 + 1);
    expect(core.view(state, "p1").lead).toBe(1);
    expect(core.view(state, "p2").lead).toBe(-1);
  });

  it("shows both powers and the tap counts in the view", () => {
    const state = wait(mash(fresh(), "p2", 3), 0);
    const view = core.view(state, "p1");
    expect(view.power).toEqual({ p1: 0, p2: 3 });
    expect(view.taps).toEqual({ p1: 0, p2: 3 });
    expect(view.edge).toBe(RING_EDGE);
    expect(view.you).toBe("p1");
  });

  it("stops pushing half a second after the last tap, so a lapse hurts", () => {
    const burst = duel(fresh(), 2, 0, 12);
    const lapsed = wait(burst, POWER_WINDOW + 1);
    const settled = wait(lapsed, 40);
    expect(powerOf(lapsed, "p1")).toBe(0);
    expect(settled.position).toBe(lapsed.position);
    // a steady rival cadence then pushes back
    const pushedBack = duel(settled, 0, 4, 40);
    expect(pushedBack.position).toBeLessThan(settled.position);
  });
});

describe("72 sumo tap: the tap cap and illegal input", () => {
  it("drops a second tap from one seat within 2 steps and accepts it on the second step", () => {
    const state = tap(fresh(), "p1");
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
    expect(() => applyTap(state, "p1")).toThrow(/p1 cannot tap now/);
    const later = wait(state, 1);
    expect(core.isLegal(later, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(state, TAP_GAP), "p1", { type: "tap" })).toBe(true);
    // the other seat is not capped by this one
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
  });

  it("rejects malformed actions", () => {
    const state = fresh();
    for (const bad of [null, undefined, {}, { type: "slap" }, "tap", 3]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
  });

  it("refuses every tap once the bout is decided", () => {
    const done = duel(fresh(), 2, 0, 1000);
    expect(done.winner).toBe("p1");
    expect(core.actor(done)).toBeNull();
    expect(core.isLegal(wait(done, 5), "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(done, 5), "p2", { type: "tap" })).toBe(false);
    expect(wait(done, 3)).toBe(done);
  });
});

describe("72 sumo tap: winning, the cap and sudden death", () => {
  it("pushes the rival out at the ring edge and stops at the edge", () => {
    const done = duel(fresh(), 2, 0, 1000);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(done.position).toBe(RING_EDGE);
    expect(core.view(done, "p1").winner).toBe("p1");
    expect(core.score?.(done)).toEqual({ p1: RING_EDGE, p2: 0 });
  });

  it("lets seat 2 win from the other edge", () => {
    const done = duel(fresh(), 0, 2, 1000);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
    expect(done.position).toBe(-RING_EDGE);
    expect(core.view(done, "p2").lead).toBe(RING_EDGE);
  });

  it("needs more than 30 steps for a lone mash to reach the edge, because power builds up", () => {
    expect(core.outcome(duel(fresh(), 2, 0, 30))).toBeNull();
    expect(core.outcome(duel(fresh(), 2, 0, 60))).toEqual({ winner: "p1" });
  });

  it("hands the bout to the leader at the 30 s cap", () => {
    // p1 taps once in a while so the position stays well inside the ring on its side
    let state: SumoState = { ...fresh(), tick: BOUT_CAP - 2, position: 40 };
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(state.tick).toBe(BOUT_CAP);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.outcome(wait({ ...fresh(), tick: BOUT_CAP - 1, position: -40 }, 1))).toEqual({
      winner: "p2",
    });
  });

  it("plays on in sudden death while the position sits exactly on the mark", () => {
    let state: SumoState = { ...fresh(), tick: BOUT_CAP - 1 };
    state = wait(state, 20);
    expect(state.tick).toBe(BOUT_CAP + 19);
    expect(core.outcome(state)).toBeNull();
    expect(core.actor(state)).toBe("both");
    state = wait(tap(state, "p2"), 1);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("is a pure function: apply and step never change their input", () => {
    const before = mash(fresh(), "p1", 5);
    const frozen = JSON.stringify(before);
    applyTap(wait(before, 2), "p2");
    stepSumo(before);
    expect(JSON.stringify(before)).toBe(frozen);
  });
});

describe("72 sumo tap: determinism", () => {
  it("gives the same state for the same inputs", () => {
    const play = () => duel(fresh(5), 3, 4, 500);
    expect(play()).toEqual(play());
  });
});
