import { describe, expect, it } from "vitest";
import {
  allHome,
  applySingle,
  boardKey,
  canMoveSingle,
  checkersOf,
  destination,
  direction,
  initialBoard,
  isComplete,
  ownAt,
  pipCount,
  singleMoves,
} from "./board";
import { makeBoard } from "./helpers.testkit";

describe("26 backgammon: board", () => {
  it("starts with fifteen checkers a side on the standard points", () => {
    const board = initialBoard();
    expect(checkersOf(board, "p1")).toBe(15);
    expect(checkersOf(board, "p2")).toBe(15);
    expect(ownAt(board, "p1", 23)).toBe(2);
    expect(ownAt(board, "p1", 12)).toBe(5);
    expect(ownAt(board, "p1", 7)).toBe(3);
    expect(ownAt(board, "p1", 5)).toBe(5);
    expect(ownAt(board, "p2", 0)).toBe(2);
    expect(ownAt(board, "p2", 11)).toBe(5);
    expect(ownAt(board, "p2", 16)).toBe(3);
    expect(ownAt(board, "p2", 18)).toBe(5);
    expect(pipCount(board, "p1")).toBe(167);
    expect(pipCount(board, "p2")).toBe(167);
  });

  it("moves Red down and Blue up, and finds the landing point", () => {
    expect(direction("p1")).toBe(-1);
    expect(direction("p2")).toBe(1);
    expect(destination("p1", 10, 4)).toBe(6);
    expect(destination("p2", 10, 4)).toBe(14);
    expect(destination("p1", 2, 3)).toBeNull();
    expect(destination("p2", 21, 4)).toBeNull();
    expect(destination("p1", "bar", 1)).toBe(23);
    expect(destination("p1", "bar", 6)).toBe(18);
    expect(destination("p2", "bar", 1)).toBe(0);
    expect(destination("p2", "bar", 6)).toBe(5);
  });

  it("blocks points with two rival checkers and allows a lone one to be hit", () => {
    const board = makeBoard({ 10: 1 }, { 7: 2, 8: 1 });
    expect(canMoveSingle(board, "p1", 10, 3)).toBe(false);
    expect(canMoveSingle(board, "p1", 10, 2)).toBe(true);
    const hit = applySingle(board, "p1", { from: 10, die: 2 });
    expect(hit.points[8]).toBe(1);
    expect(hit.points[10]).toBe(0);
    expect(hit.bar.p2).toBe(1);
  });

  it("enters from the bar before anything else", () => {
    const board = makeBoard({ 10: 2 }, { 20: 1 }, { bar: { p1: 1 } });
    expect(canMoveSingle(board, "p1", 10, 2)).toBe(false);
    expect(canMoveSingle(board, "p1", "bar", 4)).toBe(true);
    expect(canMoveSingle(board, "p1", "bar", 5)).toBe(true);
    expect(singleMoves(board, "p1", [3, 5])).toEqual([
      { from: "bar", die: 3 },
      { from: "bar", die: 5 },
    ]);
    const blocked = makeBoard({ 10: 2 }, { 20: 2 }, { bar: { p1: 1 } });
    expect(canMoveSingle(blocked, "p1", "bar", 4)).toBe(false);
    expect(canMoveSingle(makeBoard({ 10: 1 }, {}), "p1", "bar", 4)).toBe(false);
    const entered = applySingle(board, "p1", { from: "bar", die: 4 });
    expect(entered.bar.p1).toBe(0);
    expect(entered.points[20]).toBe(1);
    expect(entered.bar.p2).toBe(1);
  });

  it("rejects malformed moves and empty sources", () => {
    const board = initialBoard();
    expect(canMoveSingle(board, "p1", 23, 0)).toBe(false);
    expect(canMoveSingle(board, "p1", 23, 7)).toBe(false);
    expect(canMoveSingle(board, "p1", 23, 1.5)).toBe(false);
    expect(canMoveSingle(board, "p1", -1, 1)).toBe(false);
    expect(canMoveSingle(board, "p1", 24, 1)).toBe(false);
    expect(canMoveSingle(board, "p1", 1.5, 1)).toBe(false);
    expect(canMoveSingle(board, "p1", 22, 1)).toBe(false);
    expect(canMoveSingle(board, "p2", 23, 1)).toBe(false);
  });

  it("bears off only when every checker is home, by exact die or the highest point", () => {
    const home = makeBoard({ 0: 1, 2: 2, 4: 1 }, { 20: 1 });
    expect(allHome(home, "p1")).toBe(true);
    expect(canMoveSingle(home, "p1", 4, 5)).toBe(true);
    expect(canMoveSingle(home, "p1", 4, 4)).toBe(true);
    expect(canMoveSingle(home, "p1", 2, 3)).toBe(true);
    expect(canMoveSingle(home, "p1", 2, 6)).toBe(false);
    expect(canMoveSingle(home, "p1", 0, 2)).toBe(false);
    expect(canMoveSingle(home, "p1", 0, 1)).toBe(true);
    expect(canMoveSingle(home, "p1", 4, 6)).toBe(true);
    const off = applySingle(home, "p1", { from: 0, die: 1 });
    expect(off.off.p1).toBe(1);
    expect(off.points[0]).toBe(0);
    expect(isComplete(off, "p1")).toBe(false);

    const away = makeBoard({ 0: 1, 8: 1 }, { 20: 1 });
    expect(allHome(away, "p1")).toBe(false);
    expect(canMoveSingle(away, "p1", 0, 1)).toBe(false);
    const barred = makeBoard({ 0: 1 }, {}, { bar: { p1: 1 } });
    expect(allHome(barred, "p1")).toBe(false);
  });

  it("bears Blue off past point 23", () => {
    const board = makeBoard({ 3: 1 }, { 18: 1, 21: 1, 23: 1 });
    expect(allHome(board, "p2")).toBe(true);
    expect(canMoveSingle(board, "p2", 23, 1)).toBe(true);
    expect(canMoveSingle(board, "p2", 21, 3)).toBe(true);
    expect(canMoveSingle(board, "p2", 21, 4)).toBe(false);
    expect(canMoveSingle(board, "p2", 18, 6)).toBe(true);
    expect(canMoveSingle(board, "p2", 21, 6)).toBe(false);
    const done = applySingle(makeBoard({ 3: 1 }, { 23: 1 }, { off: { p2: 14 } }), "p2", {
      from: 23,
      die: 1,
    });
    expect(isComplete(done, "p2")).toBe(true);
  });

  it("counts pips including the bar and keys boards uniquely", () => {
    const board = makeBoard({ 3: 2 }, { 20: 1 }, { bar: { p1: 1 } });
    expect(pipCount(board, "p1")).toBe(25 + 8);
    expect(pipCount(board, "p2")).toBe(4);
    expect(boardKey(board)).not.toBe(boardKey(initialBoard()));
    expect(boardKey(board)).toBe(boardKey(makeBoard({ 3: 2 }, { 20: 1 }, { bar: { p1: 1 } })));
  });
});
