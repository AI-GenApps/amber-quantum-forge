import { describe, expect, it } from "vitest";
import { QUEEN_ID } from "./constants";
import { downed, idsOf, only, place, run, send, startState } from "./fixtures";
import { core } from "./index";
import { fractionOf } from "./rules";

describe("86 Carrom view", () => {
  it("shows all 19 pieces to both seats with the seat's own pucks flagged", () => {
    const state = startState();
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.pieces).toHaveLength(19);
    expect(one.pieces.filter((p) => p.own)).toHaveLength(9);
    expect(two.pieces.filter((p) => p.own)).toHaveLength(9);
    expect(one.pieces[QUEEN_ID]).toMatchObject({ kind: "queen", own: false });
    const own1 = new Set(one.pieces.filter((p) => p.own).map((p) => p.id));
    expect(two.pieces.filter((p) => own1.has(p.id) && p.own)).toHaveLength(0);
  });

  it("turns the board half a turn for seat 2", () => {
    const state = place(startState(), 1, 30, 20);
    const one = core.view(state, "p1").pieces[1];
    const two = core.view(state, "p2").pieces[1];
    expect(one).toMatchObject({ x: 30, y: 20 });
    expect(two).toMatchObject({ x: 70, y: 80 });
  });

  it("gives both seats their baseline at the bottom of their own frame", () => {
    const state = startState(1, "p2");
    expect(core.view(state, "p2").striker?.y).toBe(84);
    expect(core.view(state, "p1").striker?.y).toBe(16);
  });

  it("reports whose turn it is and the stage", () => {
    const state = startState();
    expect(core.view(state, "p1")).toMatchObject({ yourTurn: true, stage: "slide", strikeNo: 0 });
    expect(core.view(state, "p2").yourTurn).toBe(false);
    expect(core.view({ ...state, stage: "beat" }, "p1").yourTurn).toBe(false);
    expect(core.view({ ...state, stage: "over" }, "p1").yourTurn).toBe(false);
    expect(core.view(run(state, 5), "p1").stageAge).toBe(5);
  });

  it("counts pucks down and left for each seat, by real seat", () => {
    const state = downed(startState(), [
      ...idsOf(startState(), "p1").slice(0, 2),
      idsOf(startState(), "p2")[0] as number,
    ]);
    const view = core.view(state, "p2");
    expect(view.down).toEqual({ p1: 2, p2: 1 });
    expect(view.left).toEqual({ p1: 7, p2: 8 });
    expect(view.pieces.filter((p) => p.down)).toHaveLength(3);
  });

  it("shows the queen state with the real seat", () => {
    const state = { ...startState(), queen: { status: "pending" as const, by: "p2" as const } };
    expect(core.view(state, "p1").queen).toEqual({ status: "pending", by: "p2" });
  });

  it("gives the striker's place on the seat's baseline from 0 to 1", () => {
    const state = send(startState(1, "p2"), "p2", { type: "slide", x: 0.25 });
    expect(core.view(state, "p2").slide).toBeCloseTo(0.25, 6);
    expect(core.view(state, "p1").slide).toBeCloseTo(fractionOf(state.striker?.x ?? 0), 6);
    expect(core.view({ ...state, striker: null }, "p1").slide).toBe(0.5);
    expect(core.view({ ...state, striker: null }, "p1").striker).toBeNull();
  });

  it("gives the pull and an aim line to the seat that holds it only", () => {
    const state = send(only(startState(), {}), "p1", { type: "aim", dx: 0, dy: 20 });
    const mine = core.view(state, "p1").held;
    expect(mine).toMatchObject({ dx: 0, dy: 20, armed: true });
    expect(mine?.power).toBeCloseTo(0.5, 6);
    expect(core.view(state, "p2").held).toBeNull();
    expect(core.view(startState(), "p1").held).toBeNull();
  });

  it("ends the aim line at the first piece it would touch", () => {
    const state = send(only(startState(), { 1: { x: 50, y: 60 } }), "p1", {
      type: "aim",
      dx: 0,
      dy: 20,
    });
    const line = core.view(state, "p1").held?.line;
    expect(line?.[0]).toMatchObject({ x: 50, y: 84 });
    expect(line?.[1].x).toBeCloseTo(50, 6);
    expect(line?.[1].y).toBeCloseTo(84 - (24 - 6.4), 3);
  });

  it("ends the aim line at a cushion when nothing is in the way", () => {
    const state = send(only(startState(), {}), "p1", { type: "aim", dx: 0, dy: 20 });
    expect(core.view(state, "p1").held?.line[1].y).toBeCloseTo(3.6, 6);
    const slanted = send(only(startState(), {}), "p1", { type: "aim", dx: -20, dy: 1 });
    expect(core.view(slanted, "p1").held?.line[1].x).toBeGreaterThan(50);
    const sideways = send(only(startState(), {}), "p1", { type: "aim", dx: 20, dy: 0 });
    expect(core.view(sideways, "p1").held?.line[1].x).toBeCloseTo(3.6, 6);
  });

  it("passes pieces behind the striker and off the line", () => {
    const state = send(only(startState(), { 1: { x: 50, y: 95 }, 2: { x: 80, y: 60 } }), "p1", {
      type: "aim",
      dx: 0,
      dy: 20,
    });
    expect(core.view(state, "p1").held?.line[1].y).toBeCloseTo(3.6, 6);
  });

  it("marks a short pull as not armed and draws no line", () => {
    const state = send(startState(), "p1", { type: "aim", dx: 0, dy: 3 });
    const held = core.view(state, "p1").held;
    expect(held?.armed).toBe(false);
    expect(held?.line[1]).toEqual(held?.line[0]);
  });

  it("shows seat 2 its pull and line in its own frame", () => {
    const state = send(only(startState(1, "p2"), {}), "p2", { type: "aim", dx: 0, dy: 20 });
    const held = core.view(state, "p2").held;
    expect(held).toMatchObject({ dx: 0, dy: 20 });
    expect(held?.line[0]).toMatchObject({ x: 50, y: 84 });
    expect(held?.line[1].y).toBeCloseTo(3.6, 6);
  });

  it("shows the velocity of moving pieces in the seat's frame", () => {
    const state = {
      ...startState(),
      pieces: startState().pieces.map((p) => (p.id === 1 ? { ...p, vx: 5, vy: -7 } : p)),
    };
    expect(core.view(state, "p1").pieces[1]).toMatchObject({ vx: 5, vy: -7 });
    expect(core.view(state, "p2").pieces[1]).toMatchObject({ vx: -5, vy: 7 });
  });

  it("carries the last strike and the result", () => {
    const state = { ...startState(), winner: "p1" as const };
    expect(core.view(state, "p2")).toMatchObject({ winner: "p1", draw: false, last: null });
  });
});
