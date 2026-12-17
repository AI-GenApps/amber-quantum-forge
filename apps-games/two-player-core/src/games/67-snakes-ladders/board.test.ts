import { describe, expect, it } from "vitest";
import { BOARD_SIZE, JUMPS, jumpAt, LADDERS, LAST_SQUARE, SNAKES, squareCell } from "./board";

describe("snakes and ladders board", () => {
  it("lists 8 ladders and 8 snakes with the layout of the rules file", () => {
    expect(LADDERS).toHaveLength(8);
    expect(SNAKES).toHaveLength(8);
    expect(LADDERS[0]).toEqual([3, 24]);
    expect(SNAKES[0]).toEqual([99, 58]);
  });

  it("goes the right way: ladders climb, snakes fall, all squares on the board", () => {
    for (const [from, to] of LADDERS) expect(to).toBeGreaterThan(from);
    for (const [from, to] of SNAKES) expect(to).toBeLessThan(from);
    for (const jump of JUMPS) {
      expect(jump.from).toBeGreaterThanOrEqual(2);
      expect(jump.from).toBeLessThan(LAST_SQUARE);
      expect(jump.to).toBeGreaterThanOrEqual(2);
      expect(jump.to).toBeLessThan(LAST_SQUARE);
    }
  });

  it("uses no square for two items and chains no jumps", () => {
    const squares = JUMPS.flatMap((jump) => [jump.from, jump.to]);
    expect(new Set(squares).size).toBe(squares.length);
    for (const jump of JUMPS) expect(jumpAt(jump.to)).toBeNull();
  });

  it("finds the jump on a square", () => {
    expect(jumpAt(3)).toEqual({ kind: "ladder", from: 3, to: 24 });
    expect(jumpAt(99)).toEqual({ kind: "snake", from: 99, to: 58 });
    expect(jumpAt(4)).toBeNull();
  });

  it("numbers squares in a zig-zag from the bottom left", () => {
    expect(squareCell(1)).toEqual({ col: 0, row: 0 });
    expect(squareCell(10)).toEqual({ col: 9, row: 0 });
    expect(squareCell(11)).toEqual({ col: 9, row: 1 });
    expect(squareCell(20)).toEqual({ col: 0, row: 1 });
    expect(squareCell(21)).toEqual({ col: 0, row: 2 });
    expect(squareCell(100)).toEqual({ col: 0, row: BOARD_SIZE - 1 });
  });

  it("maps every square to its own cell", () => {
    const cells = new Set<string>();
    for (let square = 1; square <= LAST_SQUARE; square += 1) {
      const { col, row } = squareCell(square);
      cells.add(`${col},${row}`);
    }
    expect(cells.size).toBe(LAST_SQUARE);
  });

  it("rejects squares off the board", () => {
    expect(() => squareCell(0)).toThrow(RangeError);
    expect(() => squareCell(101)).toThrow(RangeError);
    expect(() => squareCell(2.5)).toThrow(RangeError);
  });
});
