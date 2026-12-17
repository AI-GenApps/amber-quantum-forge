import { describe, expect, it } from "vitest";
import { BEAT_TICKS, ROLL_TICKS } from "./constants";
import { idsOf, makeRng, only, place, run, startState, strike } from "./fixtures";
import { core } from "./index";
import type { CarromState } from "./types";

/** A round in the rolling stage with no striker and one puck on its way. */
const rolling = (state: CarromState, id: number, x: number, y: number, vx: number, vy: number) => ({
  ...place(state, id, x, y),
  stage: "roll" as const,
  stageTick: state.tick,
  striker: null,
  pieces: place(state, id, x, y).pieces.map((p) => (p.id === id ? { ...p, vx, vy } : p)),
});

const settle = (state: CarromState, steps = 600): CarromState => {
  let current = state;
  for (let i = 0; i < steps && current.stage === "roll"; i += 1) current = run(current, 1);
  return current;
};

describe("86 Carrom rolling", () => {
  it("takes a puck that rolls into a pocket and keeps the turn for its owner", () => {
    const [mine, other] = idsOf(startState(), "p1") as [number, number];
    const board = only(startState(), { [mine]: { x: 10, y: 10 }, [other]: { x: 60, y: 60 } });
    const start = rolling(board, mine, 10, 10, -40, -40);
    const done = settle(start);
    expect(done.stage).toBe("beat");
    expect(done.potted).toEqual([mine]);
    expect(done.pieces[mine]?.down).toBe(true);
    expect(done.last).toMatchObject({ own: 1, keeps: true });
  });

  it("scores a rival puck potted by the striker for the rival", () => {
    const theirs = idsOf(startState(), "p2")[0] as number;
    const start = rolling(
      only(startState(), { [theirs]: { x: 90, y: 10 } }),
      theirs,
      90,
      10,
      40,
      -40,
    );
    const done = settle(start);
    expect(done.last).toMatchObject({ own: 0, rival: 1, keeps: false });
    expect(done.pieces[theirs]?.down).toBe(true);
    expect(done.potted).toEqual([theirs]);
  });

  it("judges the strike once everything is at rest", () => {
    const mine = idsOf(startState(), "p1")[0] as number;
    const start = rolling(only(startState(), {}), mine, 50, 50, 30, 0);
    const done = settle(start);
    expect(done.stage).toBe("beat");
    expect(done.pieces[mine]).toMatchObject({ vx: 0, vy: 0, down: false });
    expect(done.pieces[mine]?.x).toBeGreaterThan(55);
  });

  it("ends a roll that is still moving after 12 s", () => {
    const mine = idsOf(startState(), "p1")[0] as number;
    const start = rolling(only(startState(), {}), mine, 50, 50, 100, 0);
    const late = { ...start, tick: start.stageTick + ROLL_TICKS - 1 };
    expect(run(late, 1).stage).toBe("beat");
    const early = { ...start, tick: start.stageTick + 5 };
    expect(run(early, 1).stage).toBe("roll");
  });

  it("holds the result for half a second, then sets up the next turn", () => {
    const done = settle(rolling(only(startState(), {}), 1, 50, 50, 30, 0));
    expect(run(done, BEAT_TICKS - 1).stage).toBe("beat");
    const next = run(done, BEAT_TICKS);
    expect(next).toMatchObject({ stage: "slide", turn: "p2", held: null, potted: [] });
    expect(next.striker).toMatchObject({ y: 16, vx: 0, vy: 0 });
  });
});

describe("86 Carrom a full strike", () => {
  it("plays a weak strike up the middle: nothing falls and the turn passes", () => {
    const state = strike(startState(), { dx: 0, dy: 12 });
    expect(state).toMatchObject({ stage: "slide", turn: "p2" });
    expect(state.strikes).toEqual({ p1: 1, p2: 0 });
    expect(state.last).toMatchObject({ seat: "p1", own: 0, foul: false });
  });

  it("fouls a striker that rolls into a pocket", () => {
    const empty = only(startState(), {});
    // from the right end of the baseline straight at a point just inside the top-left pocket
    const state = strike(empty, { dx: (75 / 110.4) * 40, dy: (81 / 110.4) * 40 }, 1);
    expect(state.last).toMatchObject({ foul: true, skipped: false, keeps: false });
  });

  it("breaks the cluster: a full-power strike up the middle moves pieces", () => {
    const state = strike(startState(), { dx: 0, dy: 40 });
    const moved = state.pieces.filter((p, i) => {
      const before = startState().pieces[i];
      return Math.hypot(p.x - (before?.x ?? 0), p.y - (before?.y ?? 0)) > 0.5;
    });
    expect(moved.length).toBeGreaterThan(3);
  });

  it("plays the same way twice from the same seed and inputs", () => {
    const a = strike(startState(7), { dx: 4, dy: 33 }, 0.3);
    const b = strike(startState(7), { dx: 4, dy: 33 }, 0.3);
    expect(b).toEqual(a);
  });

  it("alternates through both seats with strikes counted", () => {
    let state = startState();
    for (let i = 0; i < 4; i += 1) state = strike(state, { dx: 0, dy: 12 });
    expect(state.strikes).toEqual({ p1: 2, p2: 2 });
    expect(state.turn).toBe("p1");
  });

  it("does not change the state it is given", () => {
    const state = startState();
    const snapshot = JSON.stringify(state);
    core.step?.(state, { rng: makeRng(1) });
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
