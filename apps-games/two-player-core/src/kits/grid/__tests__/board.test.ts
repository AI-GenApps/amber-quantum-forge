import { describe, expect, it } from "vitest";
import {
  allCoords,
  boardFromRows,
  cellAt,
  coordKey,
  coordOf,
  countCells,
  createBoard,
  createBoardFrom,
  DIRS_ALL,
  DIRS_DIAGONAL,
  findCells,
  findLine,
  floodFill,
  hasPath,
  inBounds,
  indexOf,
  lineThrough,
  mapBoard,
  neighbors,
  peekCell,
  rowsOf,
  sameCoord,
  setCell,
  setCells,
} from "../board";

describe("board model", () => {
  it("builds boards from a fill, a maker and rows, and rejects bad sizes", () => {
    expect(createBoard(3, 2, 0).cells).toEqual([0, 0, 0, 0, 0, 0]);
    expect(createBoardFrom(2, 2, (c) => c.x + c.y * 10).cells).toEqual([0, 1, 10, 11]);
    const rows = boardFromRows([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    expect(rows).toMatchObject({ width: 3, height: 2 });
    expect(rowsOf(rows)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    expect(() => createBoard(0, 3, 0)).toThrow(RangeError);
    expect(() => createBoard(2.5, 3, 0)).toThrow(RangeError);
    expect(() => boardFromRows([])).toThrow(RangeError);
    expect(() => boardFromRows([[1], [1, 2]])).toThrow("same length");
  });

  it("maps coordinates to indexes and back", () => {
    const board = createBoard(4, 3, 0);
    expect(indexOf(board, { x: 2, y: 1 })).toBe(6);
    expect(coordOf(board, 6)).toEqual({ x: 2, y: 1 });
    expect(allCoords(board)).toHaveLength(12);
    expect(coordKey({ x: 1, y: 2 })).toBe("1,2");
    expect(sameCoord({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
    expect(sameCoord({ x: 1, y: 2 }, { x: 2, y: 1 })).toBe(false);
  });

  it("checks bounds, reads and writes without changing the old board", () => {
    const board = createBoard(3, 3, ".");
    expect(inBounds(board, { x: 2, y: 2 })).toBe(true);
    expect(inBounds(board, { x: 3, y: 0 })).toBe(false);
    expect(inBounds(board, { x: -1, y: 0 })).toBe(false);
    expect(inBounds(board, { x: 0.5, y: 0 })).toBe(false);
    const next = setCell(board, { x: 1, y: 1 }, "x");
    expect(cellAt(next, { x: 1, y: 1 })).toBe("x");
    expect(cellAt(board, { x: 1, y: 1 })).toBe(".");
    expect(peekCell(next, { x: 9, y: 9 })).toBeUndefined();
    expect(peekCell(next, { x: 1, y: 1 })).toBe("x");
    expect(() => cellAt(board, { x: 3, y: 3 })).toThrow("off the board");
    expect(() => setCell(board, { x: -1, y: 0 }, "x")).toThrow("off the board");
    const many = setCells(board, [
      [{ x: 0, y: 0 }, "a"],
      [{ x: 2, y: 2 }, "b"],
    ]);
    expect(countCells(many, (v) => v !== ".")).toBe(2);
  });

  it("maps, finds and counts cells", () => {
    const board = boardFromRows([
      [1, 0],
      [0, 1],
    ]);
    expect(mapBoard(board, (v, c) => v + c.x).cells).toEqual([1, 1, 0, 2]);
    expect(findCells(board, (v) => v === 1)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
  });

  it("lists in-bounds neighbours", () => {
    const board = createBoard(3, 3, 0);
    expect(neighbors(board, { x: 0, y: 0 })).toHaveLength(2);
    expect(neighbors(board, { x: 1, y: 1 })).toHaveLength(4);
    expect(neighbors(board, { x: 1, y: 1 }, DIRS_ALL)).toHaveLength(8);
    expect(neighbors(board, { x: 0, y: 0 }, DIRS_DIAGONAL)).toEqual([{ x: 1, y: 1 }]);
  });

  it("flood fills through passable cells and answers path questions", () => {
    const board = boardFromRows([
      [0, 0, 1, 0],
      [1, 0, 1, 0],
      [0, 0, 0, 0],
    ]);
    const open = (v: number) => v === 0;
    const reached = floodFill(board, [{ x: 0, y: 0 }], open);
    expect(reached).toHaveLength(9);
    expect(floodFill(board, [{ x: 2, y: 0 }], open)).toEqual([]);
    expect(floodFill(board, [{ x: 9, y: 9 }], open)).toEqual([]);
    expect(
      floodFill(
        board,
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
        open,
      ).length,
    ).toBe(9);
    const goal = (c: { x: number; y: number }) => c.x === 3 && c.y === 0;
    expect(hasPath(board, [{ x: 0, y: 0 }], goal, open)).toBe(true);
    const walled = setCell(setCell(board, { x: 1, y: 2 }, 1), { x: 3, y: 1 }, 1);
    expect(hasPath(walled, [{ x: 0, y: 0 }], goal, open)).toBe(false);
  });

  it("finds straight lines in all four directions and nothing else", () => {
    const mark = (v: string) => v === "x";
    const horizontal = boardFromRows([
      [".", ".", ".", "."],
      ["x", "x", "x", "."],
      [".", ".", ".", "."],
    ]);
    expect(lineThrough(horizontal, { x: 1, y: 1 }, 3, mark)).toHaveLength(3);
    expect(lineThrough(horizontal, { x: 1, y: 1 }, 4, mark)).toBeNull();
    expect(lineThrough(horizontal, { x: 0, y: 0 }, 1, mark)).toBeNull();
    expect(lineThrough(horizontal, { x: 7, y: 0 }, 1, mark)).toBeNull();
    const vertical = boardFromRows([
      ["x", "."],
      ["x", "."],
      ["x", "."],
    ]);
    expect(findLine(vertical, 3, mark)).toHaveLength(3);
    const diagonal = boardFromRows([
      [".", ".", "x"],
      [".", "x", "."],
      ["x", ".", "."],
    ]);
    expect(findLine(diagonal, 3, mark)).toHaveLength(3);
    const down = boardFromRows([
      ["x", ".", "."],
      [".", "x", "."],
      [".", ".", "x"],
    ]);
    expect(findLine(down, 3, mark)).toHaveLength(3);
    expect(findLine(createBoard(3, 3, "."), 3, mark)).toBeNull();
  });
});
