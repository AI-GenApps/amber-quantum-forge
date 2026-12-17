import { describe, expect, it } from "vitest";
import { applySingle, initialBoard } from "./board";
import { makeBoard } from "./helpers.testkit";
import { createTurnSolver, diceToPlay, without } from "./turns";

describe("26 backgammon: turn rules", () => {
  it("lists the dice to play: two, or four after doubles", () => {
    expect(diceToPlay(2, 5)).toEqual([5, 2]);
    expect(diceToPlay(4, 4)).toEqual([4, 4, 4, 4]);
    expect(without([6, 3], 3)).toEqual([6]);
    expect(without([6, 3], 5)).toEqual([6, 3]);
  });

  it("plays both dice when it is possible, one plan per resulting board", () => {
    const solver = createTurnSolver("p1");
    const board = initialBoard();
    expect(solver.depth(board, [5, 3])).toBe(2);
    const plans = solver.plans(board, [5, 3]);
    expect(plans.length).toBeGreaterThan(5);
    expect(plans.every((plan) => plan.moves.length === 2)).toBe(true);
    expect(new Set(plans.map((plan) => JSON.stringify(plan.board))).size).toBe(plans.length);
  });

  it("plays the one die that fits when the other cannot be played", () => {
    const board = makeBoard({ 8: 1 }, { 7: 2, 4: 2 });
    const solver = createTurnSolver("p1");
    // The 3 lands on 5; the 1 is blocked at 7, and from 5 the 1 is blocked at 4.
    expect(solver.depth(board, [3, 1])).toBe(1);
    expect(solver.legal(board, [3, 1])).toEqual([{ from: 8, die: 3 }]);
  });

  it("forces the higher die when either die alone can be played but not both", () => {
    const solver = createTurnSolver("p1");
    const open = makeBoard({ 5: 1 }, { 16: 2, 3: 2 }, { bar: { p1: 1 } });
    // Enter with the 6 (point 18) or the 2 (point 22); neither leaves a playable second die.
    expect(solver.depth(open, [6, 2])).toBe(1);
    expect(solver.legal(open, [6, 2])).toEqual([{ from: "bar", die: 6 }]);
    const closedSix = makeBoard({ 5: 1 }, { 16: 2, 3: 2, 18: 2 }, { bar: { p1: 1 } });
    expect(solver.legal(closedSix, [6, 2])).toEqual([{ from: "bar", die: 2 }]);
  });

  it("plays four moves after doubles and stops when nothing fits", () => {
    const solver = createTurnSolver("p1");
    const board = initialBoard();
    expect(solver.depth(board, [3, 3, 3, 3])).toBe(4);
    const plans = solver.plans(board, [3, 3, 3, 3]);
    expect(plans.every((plan) => plan.moves.length === 4)).toBe(true);
    const stuck = makeBoard({ 10: 1 }, { 7: 2 });
    expect(solver.depth(stuck, [3, 3, 3, 3])).toBe(0);
    expect(solver.legal(stuck, [3, 3, 3, 3])).toEqual([]);
    expect(solver.plans(stuck, [3, 3, 3, 3])).toEqual([{ moves: [], board: stuck }]);
    expect(solver.depth(stuck, [])).toBe(0);
  });

  it("only offers moves that keep a full-length turn possible", () => {
    const board = makeBoard({ 10: 1, 7: 1 }, { 4: 2 });
    const solver = createTurnSolver("p1");
    const total = solver.depth(board, [6, 3]);
    const legal = solver.legal(board, [6, 3]);
    expect(total).toBe(2);
    expect(legal.length).toBeGreaterThan(0);
    for (const move of legal) {
      const next = applySingle(board, "p1", move);
      expect(solver.depth(next, without([6, 3], move.die))).toBe(total - 1);
    }
    // 10 -> 4 with the 6 and 7 -> 4 with the 3 are blocked.
    expect(legal.some((m) => m.from === 10 && m.die === 6)).toBe(false);
    expect(legal.some((m) => m.from === 7 && m.die === 3)).toBe(false);
  });

  it("works for Blue too", () => {
    const solver = createTurnSolver("p2");
    const plans = solver.plans(initialBoard(), [6, 1]);
    expect(plans.length).toBeGreaterThan(3);
    expect(plans.every((plan) => plan.moves.every((m) => m.die === 6 || m.die === 1))).toBe(true);
  });
});
