import { describe, expect, it } from "vitest";
import { HEIGHT, WIDTH } from "./constants";
import { place, pullBack, run, send, startState } from "./fixtures";
import { slingPuckCore as core } from "./index";

describe("68 Sling Puck view", () => {
  it("shows every puck in each seat's own frame, own pucks flagged", () => {
    const state = startState(3);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.pucks).toHaveLength(8);
    expect(v1.pucks.filter((p) => p.own)).toHaveLength(4);
    expect(v1.yourTurn).toBe(true);
    expect(v2.yourTurn).toBe(false);
    for (const puck of v1.pucks) {
      const other = v2.pucks.find((p) => p.id === puck.id);
      expect(other?.own).toBe(!puck.own);
      expect(other?.x).toBeCloseTo(WIDTH - puck.x);
      expect(other?.y).toBeCloseTo(HEIGHT - puck.y);
    }
    // Own pucks sit on the near (bottom) half in both frames.
    expect(v1.pucks.filter((p) => p.own).every((p) => p.y > 85)).toBe(true);
    expect(v2.pucks.filter((p) => p.own).every((p) => p.y > 85)).toBe(true);
    expect(v1.home).toEqual({ p1: 4, p2: 4 });
    expect(v1.across).toEqual({ p1: 0, p2: 0 });
    expect(v1.held).toBeNull();
    expect(v1.last).toBeNull();
    expect(v1.flickNo).toBe(0);
  });

  it("turns velocity for the other seat and counts the badge", () => {
    let state = place(startState(), { 0: { x: 50, y: 60 }, 4: { x: 50, y: 100 } });
    state = send(send(state, "p1", pullBack(1, 30)), "p1", { type: "release" });
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    const mover1 = v1.pucks.find((p) => p.id === 1);
    const mover2 = v2.pucks.find((p) => p.id === 1);
    expect(mover1?.vy).toBeLessThan(0);
    expect(mover2?.vy).toBeGreaterThan(0);
    expect(v1.across).toEqual({ p1: 1, p2: 1 });
    expect(v1.home).toEqual({ p1: 3, p2: 3 });
    expect(v1.pucks.find((p) => p.id === 0)?.across).toBe(true);
    expect(v1.last).toEqual({ seat: "p1", puck: 1, power: 0.6, skipped: false });
    expect(v1.flicks).toEqual({ p1: 1, p2: 0 });
  });

  it("gives the pull and a short aim line only to the seat that holds it", () => {
    const state = send(startState(), "p1", pullBack(0, 40));
    const mine = core.view(state, "p1");
    expect(mine.held?.puck).toBe(0);
    expect(mine.held?.power).toBeCloseTo(0.8);
    expect(mine.held?.armed).toBe(true);
    const [from, to] = mine.held?.line ?? [];
    expect(from).toEqual({ x: state.pucks[0]?.x, y: state.pucks[0]?.y });
    // The aim line points up the screen from the puck: 25% of the full path at 80% power.
    expect(to?.x).toBeCloseTo(from?.x ?? 0);
    expect((from?.y ?? 0) - (to?.y ?? 0)).toBeCloseTo(0.25 * 0.8 * (220 / 0.6));
    expect(core.view(state, "p2").held).toBeNull();
  });

  it("flags a pull under 8 units as not armed, and a zero pull has a line of no length", () => {
    const short = core.view(send(startState(), "p1", pullBack(0, 5)), "p1");
    expect(short.held?.armed).toBe(false);
    const none = core.view(send(startState(), "p1", { type: "aim", puck: 0, dx: 0, dy: 0 }), "p1");
    expect(none.held?.line[0]).toEqual(none.held?.line[1]);
  });

  it("seat 2's pull reads in its own frame", () => {
    const state = send(startState(1, "p2"), "p2", { type: "aim", puck: 4, dx: 12, dy: 25 });
    const held = core.view(state, "p2").held;
    expect(held?.dx).toBe(12);
    expect(held?.dy).toBe(25);
    // Up the screen in its frame: the line end has a smaller y than the puck.
    expect(held?.line[1].y).toBeLessThan(held?.line[0].y ?? 0);
  });

  it("hides the pull once the pucks slide and shows the finished round", () => {
    let state = send(send(startState(), "p1", pullBack(0, 30)), "p1", { type: "release" });
    expect(core.view(state, "p1").held).toBeNull();
    state = run(state, 5);
    expect(core.view(state, "p1").stageAge).toBe(5);
    const over = { ...startState(), stage: "over" as const, draw: true };
    expect(core.view(over, "p1").draw).toBe(true);
    expect(core.view(over, "p1").yourTurn).toBe(false);
  });
});
