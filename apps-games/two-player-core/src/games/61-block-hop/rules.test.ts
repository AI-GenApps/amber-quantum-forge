import { describe, expect, it } from "vitest";
import { drop, fresh, send, wait, withPad } from "./helpers.testkit";
import { core } from "./index";
import {
  HALF_RANGE,
  HOP_TICKS,
  MAX_SPEED,
  MIN_OVERLAP,
  ROUND_TICKS,
  START_SPEED,
  START_WIDTH,
  STUN_TICKS,
  speedFor,
} from "./rules";

/** A seat whose block hangs `offset` pt from the tower centre. */
const at = (offset: number, patch = {}) => withPad(fresh(), "p1", { x: offset, ...patch });

describe("61 block hop: setup", () => {
  it("starts both pads identical: full-width tower, block on the same side and moving the same way", () => {
    const state = fresh();
    expect(state.pads.p1).toEqual(state.pads.p2);
    expect(state.pads.p1.w).toBe(START_WIDTH);
    expect(state.pads.p1.points).toBe(0);
    expect(Math.abs(state.pads.p1.x)).toBeLessThanOrEqual(HALF_RANGE);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("describes the match: best of 3 rounds", () => {
    expect(core.id).toBe("61-block-hop");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
  });

  it("is deterministic and the seed changes the start", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(wait(fresh(4), 500)).toEqual(wait(fresh(4), 500));
    const starts = new Set(Array.from({ length: 20 }, (_, i) => fresh(i + 1).pads.p1.x));
    expect(starts.size).toBeGreaterThan(10);
  });
});

describe("61 block hop: sliding", () => {
  it("slides at 140 pt/s and turns round at the ends of the 300 pt range", () => {
    const state = wait(withPad(fresh(), "p1", { x: 0, dir: 1 }), 60);
    expect(state.pads.p1.x).toBeCloseTo(140, 5);
    const turned = wait(withPad(fresh(), "p1", { x: 149, dir: 1 }), 1);
    expect(turned.pads.p1.dir).toBe(-1);
    expect(turned.pads.p1.bounces).toBe(1);
    expect(turned.pads.p1.x).toBeLessThanOrEqual(HALF_RANGE);
    const left = wait(withPad(fresh(), "p1", { x: -149, dir: -1 }), 1);
    expect(left.pads.p1.dir).toBe(1);
    expect(left.pads.p1.x).toBeGreaterThanOrEqual(-HALF_RANGE);
  });

  it("stays inside the range over a whole round", () => {
    let state = fresh(3);
    for (let i = 0; i < ROUND_TICKS - 1; i += 1) {
      state = wait(state, 1);
      expect(Math.abs(state.pads.p1.x)).toBeLessThanOrEqual(HALF_RANGE);
    }
  });

  it("speeds up 6% per block landed and caps at 320 pt/s", () => {
    expect(speedFor(0)).toBe(START_SPEED);
    expect(speedFor(1)).toBeCloseTo(148.4, 5);
    expect(speedFor(14)).toBeLessThan(MAX_SPEED);
    expect(speedFor(15)).toBe(MAX_SPEED);
    expect(core.view(at(0, { landed: 3 }), "p1").pads.p1.speed).toBeCloseTo(
      START_SPEED * 1.06 ** 3,
      5,
    );
  });
});

describe("61 block hop: dropping", () => {
  it("scores 3 for a perfect drop within 6 pt and keeps the width", () => {
    for (const offset of [0, 6, -6]) {
      const next = drop(at(offset), "p1");
      expect(next.pads.p1.points).toBe(3);
      expect(next.pads.p1.w).toBe(START_WIDTH);
      expect(next.pads.p1.topX).toBe(0);
      expect(next.pads.p1.height).toBe(1);
      expect(next.pads.p1.last).toEqual({ kind: "perfect", at: 0 });
    }
  });

  it("scores 1 for a trimmed landing and the block becomes the new, narrower top", () => {
    const next = drop(at(30), "p1");
    expect(next.pads.p1.points).toBe(1);
    expect(next.pads.p1.w).toBe(90);
    expect(next.pads.p1.topX).toBe(15);
    expect(next.pads.p1.last?.kind).toBe("trim");
    const flipped = drop(at(-7), "p1");
    expect(flipped.pads.p1.w).toBe(113);
    expect(flipped.pads.p1.topX).toBe(-3.5);
  });

  it("measures the offset from the trimmed top, not from the middle", () => {
    const trimmed = withPad(at(0), "p1", { w: 90, topX: 15, x: 20 });
    expect(drop(trimmed, "p1").pads.p1.last?.kind).toBe("perfect");
    const off = withPad(at(0), "p1", { w: 90, topX: 15, x: 60 });
    const next = drop(off, "p1");
    expect(next.pads.p1.w).toBe(45);
    expect(next.pads.p1.topX).toBe(37.5);
  });

  it("keeps a block that overlaps by 24 pt and misses at 23", () => {
    const edge = drop(at(START_WIDTH - MIN_OVERLAP), "p1");
    expect(edge.pads.p1.last?.kind).toBe("trim");
    expect(edge.pads.p1.w).toBe(MIN_OVERLAP);
    const miss = drop(at(START_WIDTH - MIN_OVERLAP + 1), "p1");
    expect(miss.pads.p1.last?.kind).toBe("miss");
  });

  it("takes a point off for a miss (never below zero), restarts the tower and stuns for 0.6 s", () => {
    const high = withPad(at(140), "p1", { points: 5, w: 40, topX: 3, height: 4, landed: 4 });
    const next = drop(high, "p1");
    expect(next.pads.p1.points).toBe(4);
    expect(next.pads.p1.w).toBe(START_WIDTH);
    expect(next.pads.p1.topX).toBe(0);
    expect(next.pads.p1.height).toBe(0);
    expect(next.pads.p1.landed).toBe(4);
    expect(core.isLegal(wait(next, STUN_TICKS - 1), "p1", { type: "drop" })).toBe(false);
    expect(core.isLegal(wait(next, STUN_TICKS), "p1", { type: "drop" })).toBe(true);
    expect(drop(at(200), "p1").pads.p1.points).toBe(0);
  });

  it("ignores further taps during the 0.5 s hop beat", () => {
    const next = drop(at(0), "p1");
    expect(core.isLegal(next, "p1", { type: "drop" })).toBe(false);
    expect(core.view(next, "p1").pads.p1.ready).toBe(false);
    expect(() => drop(next, "p1")).toThrow(/cannot drop/);
    expect(core.isLegal(wait(next, HOP_TICKS - 1), "p1", { type: "drop" })).toBe(false);
    expect(core.isLegal(wait(next, HOP_TICKS), "p1", { type: "drop" })).toBe(true);
    expect(core.legalActions?.(next, "p1")).toEqual([]);
    expect(core.legalActions?.(fresh(), "p1")).toEqual([{ type: "drop" }]);
  });

  it("keeps the two towers independent and does not change the state it was given", () => {
    const state = at(0);
    const frozen = structuredClone(state);
    const next = drop(state, "p1");
    expect(state).toEqual(frozen);
    expect(next.pads.p2).toEqual(state.pads.p2);
    expect(core.isLegal(next, "p2", { type: "drop" })).toBe(true);
    const both = drop(next, "p2");
    expect(both.pads.p2.points).toBeGreaterThan(0);
  });

  it("rejects malformed input", () => {
    const state = fresh();
    for (const bad of [{ type: "tap" }, { type: "steer" }, null, "drop", 3]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
    expect(() => send(state, "p1", { type: "tap" } as never)).toThrow();
  });
});

describe("61 block hop: the round", () => {
  it("runs 30 s then gives the round to the seat with more points", () => {
    const lead = wait(drop(at(0), "p1"), ROUND_TICKS - 1);
    expect(lead.result).toBeNull();
    const done = wait(lead, 1);
    expect(done.result).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    const other = wait(drop(withPad(fresh(), "p2", { x: 0 }), "p2"), ROUND_TICKS);
    expect(other.result).toBe("p2");
  });

  it("draws the round on equal points, including 0 to 0", () => {
    expect(wait(fresh(), ROUND_TICKS).result).toBe("draw");
    const even = drop(drop(withPad(at(0), "p2", { x: 0 }), "p1"), "p2");
    expect(core.score?.(even)).toEqual({ p1: 3, p2: 3 });
    const level = wait(even, ROUND_TICKS);
    expect(level.result).toBe("draw");
    expect(core.outcome(level)).toEqual({ winner: "draw" });
  });

  it("refuses drops and freezes the state once the round is decided", () => {
    const done = wait(fresh(), ROUND_TICKS);
    expect(core.isLegal(done, "p1", { type: "drop" })).toBe(false);
    expect(core.step?.(done, { rng: { next: () => 0 } as never })).toBe(done);
    expect(core.view(done, "p1").left).toBe(0);
    expect(core.view(done, "p1").pads.p1.ready).toBe(false);
  });

  it("shows both pads and the time left in every view", () => {
    const state = wait(drop(at(0), "p1"), 100);
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.you).toBe("p1");
    expect(theirs.you).toBe("p2");
    expect(mine.pads).toEqual(theirs.pads);
    expect(mine.left).toBe(ROUND_TICKS - 100);
    expect(mine.pads.p1.points).toBe(3);
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 0 });
  });
});
