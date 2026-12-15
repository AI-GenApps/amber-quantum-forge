import { describe, expect, it } from "vitest";
import { FIELD_H, FIELD_W, FLIGHT_TICKS, STAR_START } from "./constants";
import { run, startState, straight, swipe } from "./fixtures";
import { swipeFor } from "./flight";
import { bambooSliceCore as core } from "./index";

describe("44 Bamboo Slice view", () => {
  it("shows the whole field to both seats, in each seat's own frame", () => {
    const state = startState();
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.yourTurn).toBe(true);
    expect(v2.yourTurn).toBe(false);
    expect(v1.own).toEqual(state.canes.p1);
    expect(v1.targets).toEqual([...state.canes.p2].reverse());
    expect(v1.left).toEqual({ p1: 7, p2: 7 });
    expect(v1.star).toEqual(STAR_START);
    expect(v1.flightProgress).toBeNull();
    expect(v1.last).toBeNull();
    expect(v1.lastOwn).toBeNull();
  });

  it("turns the flight and the result for the watching seat", () => {
    let state = swipe(startState(), "p1", swipeFor(-0.3, 0.5));
    state = run(state, FLIGHT_TICKS / 2);
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.flightProgress).toBeCloseTo(0.5);
    expect(theirs.star.x).toBeCloseTo(FIELD_W - mine.star.x);
    expect(theirs.star.y).toBeCloseTo(FIELD_H - mine.star.y);
    state = run(state, FLIGHT_TICKS / 2);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.last?.byYou).toBe(true);
    expect(b.last?.byYou).toBe(false);
    expect(b.last?.crossX).toBeCloseTo(FIELD_W - (a.last?.crossX ?? 0));
    expect(b.last?.path[0]).toEqual({ x: FIELD_W - STAR_START.x, y: FIELD_H - STAR_START.y });
    expect(a.lastOwn).toEqual(a.last);
    expect(b.lastOwn).toBeNull();
    // Canes the star cut: seat 1 sees them at the top, seat 2 sees its own canes at the bottom.
    for (const i of b.last?.cut ?? []) expect(b.own[i]).toBe(false);
    for (const i of a.last?.cut ?? []) expect(a.targets[i]).toBe(false);
  });

  it("shows the finished round", () => {
    const over = { ...startState(), stage: "over" as const, draw: true };
    const v = core.view(over, "p2");
    expect(v.draw).toBe(true);
    expect(v.yourTurn).toBe(false);
    expect(core.view(startState(), "p1").throwNo).toBe(0);
    expect(core.view(swipe(startState(), "p1", straight), "p2").throwNo).toBe(0);
  });
});
