import { describe, expect, it } from "vitest";
import { initialBoard } from "./board";
import { evaluate, ROLLS, shotsAt } from "./evaluate";
import { makeBoard } from "./helpers.testkit";

describe("26 backgammon: evaluation", () => {
  it("lists the 21 distinct rolls worth 36 outcomes", () => {
    expect(ROLLS).toHaveLength(21);
    expect(ROLLS.reduce((sum, r) => sum + r.weight, 0)).toBe(36);
  });

  it("counts the rolls that hit a blot, with direct, combined and doubles shots", () => {
    // Blue on 5 hits a Red blot on 10 from 5 pips away: 11 direct, 4+1 and 3+2 (2 each).
    expect(shotsAt(makeBoard({ 10: 1 }, { 5: 1 }), "p1", 10)).toBe(15);
    expect(shotsAt(makeBoard({ 10: 1 }, { 9: 1 }), "p1", 10)).toBe(11);
    // 4 pips: 11 direct, 3+1 and 2+2 as (3,1) 2, doubles 2-2 and 1-1 1 each.
    expect(shotsAt(makeBoard({ 10: 1 }, { 6: 1 }), "p1", 10)).toBe(11 + 2 + 1 + 1);
    // 7 pips: only combined rolls 6+1, 5+2, 4+3.
    expect(shotsAt(makeBoard({ 10: 1 }, { 3: 1 }), "p1", 10)).toBe(6);
  });

  it("finds no shot from behind, and fewer when the path is blocked", () => {
    expect(shotsAt(makeBoard({ 10: 1 }, { 15: 1 }), "p1", 10)).toBe(0);
    const open = shotsAt(makeBoard({ 10: 1 }, { 4: 1 }), "p1", 10);
    // 6 pips; Red holds both landing points 5+1 and 4+2 and 3+3 steps are blocked? Block 5 and 6.
    const blocked = shotsAt(makeBoard({ 10: 1, 9: 2, 8: 2, 7: 2 }, { 4: 1 }), "p1", 10);
    expect(blocked).toBeLessThan(open);
  });

  it("lets only entering dice hit when the rival is on the bar", () => {
    // Red on the bar enters at 24 - die; a Blue blot on 20 is hit by a 4 (11 outcomes).
    expect(shotsAt(makeBoard({ 3: 2 }, { 20: 1 }, { bar: { p1: 1 } }), "p2", 20)).toBe(11);
    // Blue on the bar enters at die - 1; a Red blot on 2 is hit by a 3.
    expect(shotsAt(makeBoard({ 2: 1 }, { 15: 2 }, { bar: { p2: 1 } }), "p1", 2)).toBe(11);
  });

  it("is zero-sum, level at the start, and ranks sensible positions", () => {
    const start = initialBoard();
    expect(evaluate(start, "p1")).toBeCloseTo(0, 6);
    const board = makeBoard({ 3: 2, 4: 2, 5: 2 }, { 20: 1, 12: 3 }, { off: { p1: 2 } });
    expect(evaluate(board, "p1")).toBeCloseTo(-evaluate(board, "p2"), 6);
    expect(evaluate(board, "p1")).toBeGreaterThan(0);
  });

  it("dislikes the bar and exposed blots, and likes made home points", () => {
    const base = makeBoard({ 10: 2, 3: 2 }, { 20: 2, 12: 2 });
    const barred = makeBoard({ 10: 2 }, { 20: 2, 12: 2 }, { bar: { p1: 1 } });
    expect(evaluate(barred, "p1")).toBeLessThan(evaluate(base, "p1"));
    const safe = makeBoard({ 10: 2 }, { 20: 2, 5: 1 });
    const exposed = makeBoard({ 10: 1, 14: 1 }, { 20: 2, 5: 1 });
    expect(evaluate(exposed, "p1")).toBeLessThan(evaluate(safe, "p1"));
    const run = makeBoard({ 5: 2, 4: 2, 3: 2 }, { 20: 2 });
    const scattered = makeBoard({ 5: 2, 9: 2, 13: 2 }, { 20: 2 });
    expect(evaluate(run, "p1")).toBeGreaterThan(evaluate(scattered, "p1"));
  });
});
