import { describe, expect, it } from "vitest";
import {
  DAZE_STEPS,
  PAW_FIRST_AT,
  PAW_GAP_EARLY,
  PAW_GAP_LATE,
  PAW_HOLD,
  PAW_MAX_ALIVE,
  PAW_MAX_Y,
  PAW_MIN_Y,
  PAW_REACH,
  PAW_REACH_STEPS,
  PAW_RETRACT,
  PAW_TELEGRAPH,
  PAW_TOTAL,
  YARD_W,
} from "./constants";
import { fresh, wait } from "./helpers.testkit";
import {
  advancePaws,
  applyPawHits,
  makePaw,
  pawAlive,
  pawExtension,
  pawGap,
  pawHead,
  pawPhase,
  pawStrip,
} from "./paws";
import type { CheeseState, Paw } from "./types";

const paw = (patch: Partial<Paw> = {}): Paw => ({
  id: 0,
  side: "left",
  y: 300,
  born: 0,
  hit: [],
  ...patch,
});

describe("80 cheese dash: paw timeline", () => {
  it("telegraphs 0.7 s, reaches 0.4 s, holds 0.3 s and retracts 0.4 s", () => {
    expect(PAW_TELEGRAPH).toBe(42);
    expect(PAW_REACH_STEPS).toBe(24);
    expect(PAW_HOLD).toBe(18);
    expect(PAW_RETRACT).toBe(24);
    expect(PAW_TOTAL).toBe(108);
    expect(pawPhase(0)).toBe("telegraph");
    expect(pawPhase(PAW_TELEGRAPH - 1)).toBe("telegraph");
    expect(pawPhase(PAW_TELEGRAPH)).toBe("reach");
    expect(pawPhase(PAW_TELEGRAPH + PAW_REACH_STEPS)).toBe("hold");
    expect(pawPhase(PAW_TELEGRAPH + PAW_REACH_STEPS + PAW_HOLD)).toBe("retract");
  });

  it("extends from 0 to 1 and back, with no head during the telegraph", () => {
    expect(pawExtension(10)).toBe(0);
    expect(pawExtension(PAW_TELEGRAPH + PAW_REACH_STEPS / 2)).toBeCloseTo(0.5, 9);
    expect(pawExtension(PAW_TELEGRAPH + PAW_REACH_STEPS + 1)).toBe(1);
    expect(pawExtension(PAW_TOTAL - PAW_RETRACT / 2)).toBeCloseTo(0.5, 9);
    expect(pawExtension(PAW_TOTAL + 5)).toBe(0);
    expect(pawHead(paw(), 10)).toBeNull();
    expect(pawHead(paw(), PAW_TELEGRAPH + PAW_REACH_STEPS)).toEqual({ x: PAW_REACH, y: 300 });
    expect(pawHead(paw({ side: "right" }), PAW_TELEGRAPH + PAW_REACH_STEPS)).toEqual({
      x: YARD_W - PAW_REACH,
      y: 300,
    });
    expect(pawAlive(paw(), PAW_TOTAL - 1)).toBe(true);
    expect(pawAlive(paw(), PAW_TOTAL)).toBe(false);
  });

  it("sweeps a strip from its wall that covers the head and a mouse body", () => {
    const left = pawStrip(paw());
    expect(left.x0).toBe(0);
    expect(left.x1).toBeGreaterThan(PAW_REACH);
    expect(left.y0).toBeLessThan(300);
    expect(left.y1).toBeGreaterThan(300);
    const right = pawStrip(paw({ side: "right" }));
    expect(right.x1).toBe(YARD_W);
    expect(right.x0).toBeLessThan(YARD_W - PAW_REACH);
  });
});

describe("80 cheese dash: paw generator", () => {
  it("takes side and height from the seed only, inside the yard", () => {
    for (let i = 0; i < 60; i += 1) {
      const a = makePaw(5, i, 100);
      expect(makePaw(5, i, 999).y).toBe(a.y);
      expect(makePaw(5, i, 999).side).toBe(a.side);
      expect(a.y).toBeGreaterThanOrEqual(PAW_MIN_Y);
      expect(a.y).toBeLessThanOrEqual(PAW_MAX_Y);
    }
    const sides = new Set(Array.from({ length: 40 }, (_, i) => makePaw(9, i, 0).side));
    expect(sides).toEqual(new Set(["left", "right"]));
    expect(Array.from({ length: 10 }, (_, i) => makePaw(1, i, 0).y)).not.toEqual(
      Array.from({ length: 10 }, (_, i) => makePaw(2, i, 0).y),
    );
  });

  it("is the same list wherever the mice are", () => {
    const run = (x: number): Paw[] => {
      let state: CheeseState = fresh(4);
      state = { ...state, mice: { ...state.mice, p1: { ...state.mice.p1, x, pressed: true } } };
      const seen: Paw[] = [];
      for (let i = 0; i < 1500; i += 1) {
        state = wait(state, 1);
        for (const p of state.paws) if (!seen.some((s) => s.id === p.id)) seen.push(p);
      }
      return seen.map(({ id, side, y }) => ({ id, side, y, born: 0, hit: [] }));
    };
    const a = run(60);
    expect(a.length).toBeGreaterThan(5);
    expect(run(200).slice(0, 5)).toEqual(a.slice(0, 5));
  });

  it("starts the first paw at step 90 and then one every 3 s", () => {
    let state = fresh(2);
    state = wait(state, PAW_FIRST_AT - 1);
    expect(state.paws).toHaveLength(0);
    state = wait(state, 1);
    expect(state.paws).toHaveLength(1);
    expect(state.paws[0]?.born).toBe(PAW_FIRST_AT);
    expect(state.nextPawAt).toBe(PAW_FIRST_AT + PAW_GAP_EARLY);
  });

  it("shrinks the gap from 3 s to 1.6 s as a seat nears 4 cheese", () => {
    expect(pawGap({ p1: 0, p2: 0 })).toBe(PAW_GAP_EARLY);
    expect(pawGap({ p1: 2, p2: 1 })).toBe(Math.round((PAW_GAP_EARLY + PAW_GAP_LATE) / 2));
    expect(pawGap({ p1: 0, p2: 4 })).toBe(PAW_GAP_LATE);
    expect(pawGap({ p1: 5, p2: 0 })).toBe(PAW_GAP_LATE);
    expect(PAW_GAP_LATE).toBe(96);
  });

  it("never has more than two paws out, and drops each when it is gone", () => {
    const crowded = advancePaws([paw({ id: 0, born: 0 }), paw({ id: 1, born: 10 })], 2, 20, 30, 1, {
      p1: 0,
      p2: 0,
    });
    expect(crowded.paws).toHaveLength(PAW_MAX_ALIVE);
    expect(crowded.pawIndex).toBe(2);
    expect(crowded.nextPawAt).toBe(20);
    const later = advancePaws(crowded.paws, 2, 20, PAW_TOTAL + 1, 1, { p1: 0, p2: 0 });
    expect(later.paws.map((p) => p.id)).toEqual([1, 2]);
    expect(later.pawIndex).toBe(3);
  });

  it("over a long run never shows more than two paws at once", () => {
    let state = fresh(6);
    for (let i = 0; i < 3000; i += 1) {
      state = wait(state, 1);
      expect(state.paws.length).toBeLessThanOrEqual(PAW_MAX_ALIVE);
      if (state.winner !== null) break;
    }
  });
});

describe("80 cheese dash: paw hits", () => {
  const mouseAt = (x: number, y: number) => ({ ...fresh().mice.p1, x, y });

  it("dazes a mouse the head touches for 1.5 s, once per paw", () => {
    const base = fresh();
    const at = PAW_TELEGRAPH + PAW_REACH_STEPS;
    const mice = { p1: mouseAt(PAW_REACH, 300), p2: mouseAt(300, 500) };
    const first = applyPawHits([paw()], mice, at);
    expect(first.mice.p1.dazed).toBe(DAZE_STEPS);
    expect(first.mice.p2.dazed).toBe(0);
    expect(first.paws[0]?.hit).toEqual(["p1"]);
    const again = applyPawHits(
      first.paws,
      { ...first.mice, p1: { ...first.mice.p1, dazed: 0 } },
      at + 1,
    );
    expect(again.mice.p1.dazed).toBe(0);
    expect(again.paws).toEqual(first.paws);
    expect(base.paws).toEqual([]);
  });

  it("does not touch a mouse while only the strip shows, or one out of reach of the head", () => {
    const mice = { p1: mouseAt(PAW_REACH, 300), p2: mouseAt(PAW_REACH, 420) };
    const telegraph = applyPawHits([paw()], mice, 10);
    expect(telegraph.mice).toEqual(mice);
    const reach = applyPawHits([paw()], mice, PAW_TELEGRAPH + PAW_REACH_STEPS);
    expect(reach.mice.p2.dazed).toBe(0);
    expect(reach.mice.p1.dazed).toBe(DAZE_STEPS);
  });

  it("dazes a mouse standing in the strip through a whole match step", () => {
    let state: CheeseState = fresh(3);
    const strip = paw({ id: 0, born: 0, y: 300 });
    state = {
      ...state,
      cheese: null,
      cheeseAt: 1_000_000,
      nextPawAt: 1_000_000,
      paws: [strip],
      mice: { ...state.mice, p1: { ...state.mice.p1, x: PAW_REACH - 10, y: 300 } },
    };
    state = wait(state, PAW_TELEGRAPH + PAW_REACH_STEPS);
    expect(state.mice.p1.dazed).toBeGreaterThan(0);
    expect(state.paws[0]?.hit).toContain("p1");
  });
});
