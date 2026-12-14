import { describe, expect, it } from "vitest";
import { fresh, mash, tap, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import { applyTap, TAP_GAP, TARGET_LEAD } from "./rules";

describe("31 tug of war: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("31-tug-of-war");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 31,
      slug: "tug-of-war",
      name: "Tug of War",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts on the centre mark with both seats free to tap", () => {
    const state = fresh();
    expect(state.rope).toBe(0);
    expect(state.winner).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("31 tug of war: pulling", () => {
  it("moves the flag one notch toward the tapping seat", () => {
    const one = tap(fresh(), "p1");
    expect(one.rope).toBe(1);
    expect(one.taps).toEqual({ p1: 1, p2: 0 });
    const back = tap(wait(one, TAP_GAP), "p2");
    expect(back.rope).toBe(0);
    expect(core.score?.(one)).toEqual({ p1: 1, p2: 0 });
    expect(core.score?.(tap(fresh(), "p2"))).toEqual({ p1: 0, p2: 1 });
  });

  it("shows each seat the rope turned toward itself", () => {
    const state = tap(fresh(), "p1");
    expect(core.view(state, "p1")).toMatchObject({ you: "p1", pull: 1, target: TARGET_LEAD });
    expect(core.view(state, "p2")).toMatchObject({ you: "p2", pull: -1, taps: { p1: 1, p2: 0 } });
  });

  it("does not change the state it was given", () => {
    const before = fresh();
    const snapshot = JSON.stringify(before);
    tap(before, "p1");
    wait(before, 5);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it("lets both seats tap in the same step, which cancels out", () => {
    const state = tap(tap(fresh(), "p1"), "p2");
    expect(state.rope).toBe(0);
    expect(state.winner).toBeNull();
  });
});

describe("31 tug of war: the 30 taps a second cap", () => {
  it("drops a second tap from one seat in the same step and the next step", () => {
    const state = tap(fresh(), "p1");
    expect(core.isLegal(state, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(state, TAP_GAP - 1), "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(wait(state, TAP_GAP), "p1", { type: "tap" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "tap" })).toBe(true);
  });

  it("refuses an apply that the rules would drop", () => {
    expect(() => applyTap(tap(fresh(), "p1"), "p1")).toThrow(/p1 cannot tap now/);
  });
});

describe("31 tug of war: winning", () => {
  it("wins for seat 1 at a net lead of 12", () => {
    const almost = mash(fresh(), "p1", TARGET_LEAD - 1);
    expect(almost.winner).toBeNull();
    expect(core.outcome(almost)).toBeNull();
    const won = mash(almost, "p1", 1);
    expect(won.winner).toBe("p1");
    expect(won.rope).toBe(TARGET_LEAD);
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.score?.(won)).toEqual({ p1: 12, p2: 0 });
  });

  it("wins for seat 2 at a net lead of 12 even after the flag swung the other way", () => {
    const swung = mash(fresh(), "p1", 5);
    const won = mash(swung, "p2", 17);
    expect(won.winner).toBe("p2");
    expect(won.rope).toBe(-TARGET_LEAD);
    expect(won.taps).toEqual({ p1: 5, p2: 17 });
    expect(core.view(won, "p2").pull).toBe(TARGET_LEAD);
  });

  it("is a net lead, not a tap count: 12 taps each is still level", () => {
    let state = fresh();
    for (let i = 0; i < 40; i += 1) state = mash(mash(state, "p1", 1), "p2", 1);
    expect(state.rope).toBe(0);
    expect(state.winner).toBeNull();
  });

  it("ignores taps once the pull is decided", () => {
    const won = mash(fresh(), "p1", TARGET_LEAD);
    expect(core.isLegal(won, "p1", { type: "tap" })).toBe(false);
    expect(core.isLegal(won, "p2", { type: "tap" })).toBe(false);
  });
});

describe("31 tug of war: illegal input", () => {
  it.each([
    ["no action", undefined],
    ["null", null],
    ["a bare string", "tap"],
    ["a wrong type", { type: "pull" }],
    ["an empty object", {}],
  ])("rejects %s", (_name, action) => {
    expect(core.isLegal(fresh(), "p1", action as never)).toBe(false);
  });

  it("rejects an unknown seat", () => {
    expect(core.isLegal(fresh(), "p3" as never, { type: "tap" })).toBe(false);
  });
});
