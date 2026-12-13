import { describe, expect, it } from "vitest";
import { CATALYST_CAP_BONUS, DOWN, LEFT, RIGHT, slide, slidingDirections, UP } from "../src/index";
import { C } from "./helpers";

const row = (cells: number[], direction = LEFT) => {
  const board = [...cells, ...new Array(12).fill(0)];
  return slide(board, direction);
};
const left = (cells: number[]) => row(cells).board.slice(0, 4);

describe("sliding and merging equal materials", () => {
  it("merges two equal neighbours into the next material", () => {
    expect(left([1, 1, 0, 0])).toEqual([2, 0, 0, 0]);
    expect(left([0, 0, 5, 5])).toEqual([6, 0, 0, 0]);
  });

  it("merges across gaps", () => {
    expect(left([1, 0, 0, 1])).toEqual([2, 0, 0, 0]);
  });

  it("merges once per tile per swipe, pairing from the edge tiles slide to", () => {
    expect(left([1, 1, 1, 1])).toEqual([2, 2, 0, 0]);
    expect(left([1, 1, 1, 0])).toEqual([2, 1, 0, 0]);
    expect(left([0, 1, 1, 1])).toEqual([2, 1, 0, 0]);
    const right = slide([...[1, 1, 1, 0], ...new Array(12).fill(0)], RIGHT).board.slice(0, 4);
    expect(right).toEqual([0, 0, 1, 2]);
  });

  it("does not chain a merged tile into a second merge in the same swipe", () => {
    expect(left([2, 1, 1, 0])).toEqual([2, 2, 0, 0]);
    expect(left([1, 1, 2, 0])).toEqual([2, 2, 0, 0]);
    expect(left([2, 2, 3, 0])).toEqual([3, 3, 0, 0]);
  });

  it("does not merge different materials and just compacts them", () => {
    expect(left([1, 2, 0, 3])).toEqual([1, 2, 3, 0]);
  });

  it("never merges two of the last material", () => {
    const result = row([12, 12, 0, 0]);
    expect(result.changed).toBe(false);
    expect(result.board.slice(0, 4)).toEqual([12, 12, 0, 0]);
    expect(left([12, 0, 12, 0])).toEqual([12, 12, 0, 0]);
  });

  it("scores the points of the forged element", () => {
    const result = row([1, 1, 0, 0]);
    expect(result.gained).toBe(10);
    expect(result.merges).toEqual([{ at: 0, tier: 1, catalyst: false, points: 10 }]);
    expect(row([5, 5, 6, 6]).gained).toBe(150 + 210);
    expect(row([11, 11, 0, 0]).gained).toBe(660);
  });

  it("reports where every tile travelled", () => {
    const result = row([0, 1, 1, 2]);
    expect(result.travel).toEqual([
      { from: 1, to: 0 },
      { from: 2, to: 0 },
      { from: 3, to: 1 },
    ]);
  });

  it("an unchanged board is not a move", () => {
    expect(row([1, 2, 3, 4]).changed).toBe(false);
    expect(row([1, 2, 3, 4]).travel).toEqual([]);
    expect(row([1, 0, 0, 0]).changed).toBe(false);
  });
});

describe("directions", () => {
  const single = new Array(16).fill(0).map((_, i) => (i === 5 ? 1 : 0));
  it("slides a lone tile to each wall", () => {
    const at = (direction: number) => slide(single, direction).board.indexOf(1);
    expect([UP, RIGHT, DOWN, LEFT].map(at)).toEqual([1, 7, 13, 4]);
  });

  it("merges columns for up and down", () => {
    const column = (cells: number[]) => {
      const board = new Array(16).fill(0);
      cells.forEach((cell, r) => {
        board[r * 4 + 2] = cell;
      });
      return board;
    };
    const up = slide(column([0, 3, 0, 3]), UP).board;
    expect(up[2]).toBe(4);
    const down = slide(column([3, 3, 3, 0]), DOWN).board;
    expect([down[10], down[14]]).toEqual([3, 4]);
  });

  it("lists the directions that change the board, ascending", () => {
    expect(slidingDirections(single)).toEqual([0, 1, 2, 3]);
    const corner = new Array(16).fill(0);
    corner[0] = 1;
    expect(slidingDirections(corner)).toEqual([RIGHT, DOWN]);
    expect(slidingDirections(new Array(16).fill(0))).toEqual([]);
  });
});

describe("catalyst tiles", () => {
  it("upgrades any material one tier when they merge, from either side", () => {
    expect(left([1, C, 0, 0])).toEqual([2, 0, 0, 0]);
    expect(left([C, 1, 0, 0])).toEqual([2, 0, 0, 0]);
    expect(left([7, 0, C, 0])).toEqual([8, 0, 0, 0]);
    const result = row([4, C, 0, 0]);
    expect(result.merges).toEqual([{ at: 0, tier: 4, catalyst: true, points: 100 }]);
    expect(result.gained).toBe(100);
  });

  it("works with every material below the last", () => {
    for (let cell = 1; cell < 12; cell += 1) expect(left([cell, C, 0, 0])[0]).toBe(cell + 1);
  });

  it("is used up by a tile that is already the last material, which stays and scores a bonus", () => {
    const result = row([12, C, 0, 0]);
    expect(result.board.slice(0, 4)).toEqual([12, 0, 0, 0]);
    expect(result.merges[0]).toMatchObject({
      tier: 11,
      catalyst: true,
      points: CATALYST_CAP_BONUS,
    });
    expect(result.gained).toBe(CATALYST_CAP_BONUS);
  });

  it("does not merge with another catalyst", () => {
    expect(row([C, C, 0, 0]).changed).toBe(false);
    expect(left([C, 0, C, 0])).toEqual([C, C, 0, 0]);
  });

  it("takes part in one merge per swipe and acts as a blocker otherwise", () => {
    expect(left([1, C, 1, 0])).toEqual([2, 1, 0, 0]);
    expect(left([1, C, C, 0])).toEqual([2, C, 0, 0]);
    expect(left([C, C, 1, 0])).toEqual([C, 2, 0, 0]);
    expect(left([2, 1, C, 0])).toEqual([2, 2, 0, 0]);
  });

  it("a catalyst slides like any tile", () => {
    expect(left([0, 0, 0, C])).toEqual([C, 0, 0, 0]);
  });
});
