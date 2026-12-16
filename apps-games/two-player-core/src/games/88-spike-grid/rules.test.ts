import { describe, expect, it } from "vitest";
import {
  FIRST_WAVE_AT,
  GUARD_STEPS,
  HOLD_STEPS,
  HOP_STEPS,
  LATE_AT,
  TELEGRAPH,
  THRUST_STEPS,
} from "./constants";
import { flipTile } from "./floor";
import { col, floor, fresh, hop, makeRng, row, standing, wait, waveOn } from "./helpers.testkit";
import { core, meta as metadata } from "./index";
import type { SpikeState } from "./types";

const withWave = (state: SpikeState, ...waves: ReturnType<typeof waveOn>[]): SpikeState => ({
  ...state,
  waves,
  nextId: waves.length + 1,
});

describe("88 spike grid: set-up", () => {
  it("has the catalog metadata and the real-time contract", () => {
    expect(metadata).toEqual({
      id: 88,
      slug: "spike-grid",
      name: "Spike Grid",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("88-spike-grid");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({});
    expect(core.bot).toBeDefined();
  });

  it("places the seats a half turn apart and three stones off both starts", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = fresh(seed);
      expect(state.stones).toHaveLength(3);
      expect(state.hoppers.p1).toMatchObject({ col: 1, row: 3 });
      expect(state.hoppers.p2).toMatchObject({ col: 2, row: 0 });
      expect(state.nextWaveAt).toBe(FIRST_WAVE_AT);
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
    }
    expect(fresh(7)).toEqual(fresh(7));
  });
});

describe("88 spike grid: hopping", () => {
  const open = floor([{ col: 0, row: 0 }]);

  it("hops one tile in 0.18 s and holds the tile from the start of the hop", () => {
    let state = hop(open, "p1", "up");
    expect(state.hoppers.p1.hop).toEqual({ col: 1, row: 2, left: HOP_STEPS });
    state = wait(state, HOP_STEPS - 1);
    expect(state.hoppers.p1.hop).not.toBeNull();
    state = wait(state, 1);
    expect(state.hoppers.p1).toMatchObject({ col: 1, row: 2, hop: null });
  });

  it("turns the top seat's swipe by a half turn into the world frame", () => {
    const state = hop(open, "p2", "up");
    expect(state.hoppers.p2.hop).toMatchObject({ col: 2, row: 1 });
    const left = hop(open, "p2", "left");
    expect(left.hoppers.p2.hop).toMatchObject({ col: 3, row: 0 });
    const side = hop(open, "p1", "left");
    expect(side.hoppers.p1.hop).toMatchObject({ col: 0, row: 3 });
  });

  it("ignores a swipe into a stone, the wall or the rival", () => {
    const block = floor([{ col: 1, row: 2 }], { col: 1, row: 3 }, { col: 2, row: 3 });
    expect(core.isLegal(block, "p1", { type: "hop", dir: "up" })).toBe(false);
    expect(core.isLegal(block, "p1", { type: "hop", dir: "down" })).toBe(false);
    expect(core.isLegal(block, "p1", { type: "hop", dir: "right" })).toBe(false);
    expect(core.isLegal(block, "p1", { type: "hop", dir: "left" })).toBe(true);
    expect(core.isLegal(block, "p2", { type: "hop", dir: "right" })).toBe(false);
    expect(core.legalActions?.(block, "p1")).toEqual([{ type: "hop", dir: "left" }]);
  });

  it("ignores a swipe into the tile the rival is hopping to", () => {
    const state = floor([], { col: 1, row: 3 }, { col: 2, row: 2 });
    const hopping = hop(state, "p2", "up");
    // Seat 2's "up" is world down: it is hopping onto (2, 3).
    expect(core.isLegal(hopping, "p1", { type: "hop", dir: "right" })).toBe(false);
    // The tile it left stays held too.
    const toward = hop(floor([], { col: 1, row: 2 }, { col: 2, row: 2 }), "p2", "left");
    expect(core.isLegal(toward, "p1", { type: "hop", dir: "right" })).toBe(false);
  });

  it("rejects an unknown action and a swipe after the round is over", () => {
    expect(core.isLegal(open, "p1", { type: "tap" } as never)).toBe(false);
    expect(core.isLegal(open, "p1", { type: "hop", dir: "north" } as never)).toBe(false);
    const over = { ...open, hit: { p1: true, p2: false } };
    expect(core.isLegal(over, "p1", { type: "hop", dir: "up" })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });

  it("queues one swipe made during a hop and starts it on landing", () => {
    let state = hop(open, "p1", "up");
    expect(core.isLegal(state, "p1", { type: "hop", dir: "right" })).toBe(true);
    state = hop(state, "p1", "right");
    expect(state.hoppers.p1.queued).toBe("right");
    expect(core.isLegal(state, "p1", { type: "hop", dir: "left" })).toBe(false);
    state = wait(state, HOP_STEPS);
    expect(state.hoppers.p1).toMatchObject({ col: 1, row: 2 });
    expect(state.hoppers.p1.hop).toMatchObject({ col: 2, row: 2 });
    expect(state.hoppers.p1.queued).toBeNull();
    state = wait(state, HOP_STEPS);
    expect(state.hoppers.p1).toMatchObject({ col: 2, row: 2, hop: null });
  });

  it("drops a queued swipe that has become blocked", () => {
    const state = floor([{ col: 2, row: 2 }]);
    const queued = hop(hop(state, "p1", "up"), "p1", "right");
    expect(core.isLegal(hop(state, "p1", "up"), "p1", { type: "hop", dir: "right" })).toBe(false);
    const landed = wait({ ...queued }, HOP_STEPS);
    expect(landed.hoppers.p1).toMatchObject({ col: 1, row: 2, hop: null, queued: null });
  });

  it("does not let the queue run into the rival", () => {
    const state = floor([], { col: 1, row: 3 }, { col: 3, row: 2 });
    let next = hop(state, "p1", "up");
    next = hop(next, "p1", "right");
    next = { ...next, hoppers: { ...next.hoppers, p2: standing(2, 2) } };
    expect(wait(next, HOP_STEPS).hoppers.p1.hop).toBeNull();
  });

  it("does not change the state it is given", () => {
    const frozen = structuredClone(open);
    hop(open, "p1", "up");
    wait(open, 3);
    expect(open).toEqual(frozen);
  });
});

describe("88 spike grid: waves and hits", () => {
  it("starts the first telegraph at 1.5 s and the next every 1.6 s", () => {
    const first = wait(fresh(2), FIRST_WAVE_AT);
    expect(first.waves).toHaveLength(1);
    expect(first.events).toContain("wave");
    expect(first.waves[0]?.start).toBe(FIRST_WAVE_AT);
    expect(first.nextWaveAt).toBe(FIRST_WAVE_AT + 96);
    expect(wait(fresh(2), FIRST_WAVE_AT - 1).waves).toHaveLength(0);
    const late = wait({ ...fresh(2), tick: LATE_AT, nextWaveAt: LATE_AT + 1 }, 1);
    expect(late.nextWaveAt).toBe(LATE_AT + 1 + 78);
    expect(late.waves[0]?.telegraph).toBe(42);
  });

  it("hits a seat standing on a spike line when the spikes reach it", () => {
    const base = floor([], { col: 0, row: 3 }, { col: 3, row: 0 });
    const state = withWave(base, waveOn(base, [row(3)], 0));
    const early = wait(state, TELEGRAPH + 1);
    expect(early.hit).toEqual({ p1: false, p2: false });
    const late = wait(state, TELEGRAPH + THRUST_STEPS);
    expect(late.hit).toEqual({ p1: true, p2: false });
    expect(core.outcome(late)).toEqual({ winner: "p2" });
    expect(late.events).toContain("hit");
  });

  it("lets a seat behind a stone through", () => {
    const base = floor([{ col: 1, row: 3 }], { col: 2, row: 3 }, { col: 3, row: 0 });
    const state = withWave(base, waveOn(base, [row(3)], 0));
    const done = wait(state, TELEGRAPH + THRUST_STEPS + HOLD_STEPS);
    expect(done.hit.p1).toBe(false);
    expect(done.survived).toBe(1);
    expect(done.waves).toHaveLength(0);
    expect(core.score?.(done)).toEqual({ p1: 1, p2: 1 });
  });

  it("hits a seat mid-hop when either tile is under a spike", () => {
    const base = floor([], { col: 1, row: 3 }, { col: 3, row: 0 });
    const state = withWave(base, waveOn(base, [row(2)], 0, 10));
    const hopping = hop(wait(state, 8), "p1", "up");
    // Lands on row 2 after 11 steps; the spikes thrust from step 10 and reach column 1 by step 13.
    const hitStep = wait(hopping, 8);
    expect(hitStep.hit.p1).toBe(true);
  });

  it("hits a hopper leaving a lethal tile", () => {
    const base = floor([], { col: 0, row: 2 }, { col: 3, row: 0 });
    const state = withWave(base, waveOn(base, [row(2)], 0, 5));
    const away = hop(wait(state, 8), "p1", "down");
    expect(wait(away, 6).hit.p1).toBe(true);
  });

  it("ends the round as a drawn replay when both are hit on the same step", () => {
    const base = floor([], { col: 0, row: 3 }, { col: 1, row: 3 });
    const state = withWave(base, waveOn(base, [row(3)], 0));
    const done = wait(state, TELEGRAPH + THRUST_STEPS);
    expect(done.hit).toEqual({ p1: true, p2: true });
    expect(core.outcome(done)).toEqual({ winner: "draw" });
  });

  it("gives the round to the seat that is still standing", () => {
    const base = floor([], { col: 3, row: 2 }, { col: 3, row: 0 });
    const state = withWave(base, waveOn(base, [col(3)], 0));
    const done = wait(state, TELEGRAPH + THRUST_STEPS);
    expect(done.hit).toEqual({ p1: true, p2: true });
    const safe = withWave(
      floor([], { col: 2, row: 2 }, { col: 3, row: 0 }),
      waveOn(base, [col(3)], 0),
    );
    expect(core.outcome(wait(safe, TELEGRAPH + THRUST_STEPS))).toEqual({ winner: "p1" });
  });

  it("ends a round of two survivors after 60 s as a drawn replay", () => {
    const stalled = floor([], undefined, undefined, { tick: GUARD_STEPS - 1 });
    expect(core.outcome(stalled)).toBeNull();
    expect(core.outcome(wait(stalled, 1))).toEqual({ winner: "draw" });
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    const play = () => {
      let state = fresh(11);
      const rng = makeRng(5);
      for (let i = 0; i < 700; i += 1) {
        if (i === 40 && core.isLegal(state, "p1", { type: "hop", dir: "up" })) {
          state = hop(state, "p1", "up");
        }
        state = core.step?.(state, { rng }) ?? state;
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe("88 spike grid: views", () => {
  it("shows each seat the floor in its own frame", () => {
    const state = floor([{ col: 0, row: 1 }]);
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.own).toMatchObject({ col: 1, row: 3 });
    expect(two.own).toMatchObject({ col: 1, row: 3 });
    expect(one.rival).toMatchObject({ col: 2, row: 0 });
    expect(two.rival).toMatchObject({ col: 2, row: 0 });
    expect(one.stones).toEqual([{ col: 0, row: 1 }]);
    expect(two.stones).toEqual([flipTile({ col: 0, row: 1 })]);
    expect(two.size).toBe(4);
  });

  it("mirrors waves, hops and the queued swipe for the top seat", () => {
    const base = floor([]);
    const hopping = hop(hop(base, "p2", "up"), "p2", "left");
    const state = withWave(hopping, waveOn(base, [row(3)], 0));
    const two = core.view(state, "p2");
    expect(two.own.hop).toEqual({ col: 1, row: 2, left: HOP_STEPS });
    expect(two.own.queued).toBe("left");
    expect(two.waves[0]?.lines[0]).toEqual({ axis: "row", index: 0, from: "end" });
    expect(two.waves[0]?.danger).toContainEqual({ col: 3, row: 0 });
    const one = core.view(state, "p1");
    expect(one.waves[0]?.lines[0]).toEqual(row(3));
    expect(one.waves[0]).toMatchObject({ phase: "telegraph", left: TELEGRAPH });
    expect(one.rival.hop).toMatchObject({ col: 2, row: 1 });
    expect(one.rival.queued).toBe("right");
  });

  it("drops a finished wave from the view and counts the waves survived", () => {
    const base = floor([]);
    const state = withWave(base, waveOn(base, [row(0)], -200));
    expect(core.view(state, "p1").waves).toEqual([]);
    expect(core.view({ ...state, survived: 3 }, "p1").survived).toBe(3);
  });
});
