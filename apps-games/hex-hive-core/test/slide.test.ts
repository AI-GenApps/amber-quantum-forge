import { describe, expect, it } from "vitest";
import {
  CELLS,
  cellIndex,
  DIRECTIONS,
  LINES,
  MAX_TIER,
  rotateCell,
  slideBoard,
  slideLine,
} from "../src/index";
import { at, board } from "./helpers";

describe("slideLine: packing and merge order", () => {
  it("packs tiles against the front", () => {
    expect(slideLine([0, 1, 0, 2, 0]).values).toEqual([1, 2, 0, 0, 0]);
    expect(slideLine([0, 0, 0]).values).toEqual([0, 0, 0]);
    expect(slideLine([3, 0, 0]).values).toEqual([3, 0, 0]);
  });

  it("merges two equal neighbours into the next tier and scores 2^tier", () => {
    const slid = slideLine([1, 1, 0]);
    expect(slid.values).toEqual([2, 0, 0]);
    expect(slid.gain).toBe(4);
    expect(slid.sources).toEqual([[0, 1]]);
  });

  it("merges equal tiles across gaps once they are neighbours", () => {
    expect(slideLine([2, 0, 0, 2]).values).toEqual([3, 0, 0, 0]);
  });

  it("merges from the front: three equal tiles leave the merged one in front", () => {
    expect(slideLine([1, 1, 1]).values).toEqual([2, 1, 0]);
    expect(slideLine([1, 1, 1]).sources).toEqual([[0, 1], [2]]);
  });

  it("merges each tile once per slide", () => {
    expect(slideLine([1, 1, 2]).values).toEqual([2, 2, 0]);
    expect(slideLine([2, 1, 1]).values).toEqual([2, 2, 0]);
    expect(slideLine([1, 1, 2, 2]).values).toEqual([2, 3, 0, 0]);
    expect(slideLine([1, 1, 1, 1]).values).toEqual([2, 2, 0, 0]);
    expect(slideLine([1, 1, 1, 1]).gain).toBe(8);
  });

  it("handles the hex line lengths 3, 4 and 5", () => {
    expect(slideLine([1, 1, 1]).values).toEqual([2, 1, 0]);
    expect(slideLine([1, 1, 1, 1]).values).toEqual([2, 2, 0, 0]);
    expect(slideLine([1, 1, 1, 1, 1]).values).toEqual([2, 2, 1, 0, 0]);
    expect(slideLine([1, 2, 2, 1, 1]).values).toEqual([1, 3, 2, 0, 0]);
    expect(slideLine([2, 2, 2, 2, 2]).gain).toBe(16);
  });

  it("does not merge unequal tiles and leaves a packed line unchanged", () => {
    expect(slideLine([1, 2, 3]).values).toEqual([1, 2, 3]);
    expect(slideLine([1, 2, 1]).values).toEqual([1, 2, 1]);
  });

  it("never merges past the highest tier", () => {
    expect(slideLine([MAX_TIER, MAX_TIER, 0]).values).toEqual([MAX_TIER, MAX_TIER, 0]);
    expect(slideLine([MAX_TIER - 1, MAX_TIER - 1]).values).toEqual([MAX_TIER, 0]);
  });
});

describe("slideBoard: all six directions", () => {
  // A single tile in the middle of the back of its line slides to the front of that line.
  const expectedFront = [
    [1, -1, 2, -2], // NE: from the centre up-right to (2, -2)
    [1, 0, 2, 0], // SE
    [0, 1, 0, 2], // S
    [-1, 1, -2, 2], // SW
    [-1, 0, -2, 0], // NW
    [0, -1, 0, -2], // N
  ] as const;

  it.each(DIRECTIONS)("direction %i slides a tile to the edge it points at", (direction) => {
    const [, , toQ, toR] = expectedFront[direction] as readonly number[];
    const slid = slideBoard(board([[0, 0, 4]]), direction);
    expect(slid.changed).toBe(true);
    expect(at(slid.cells, toQ as number, toR as number)).toBe(4);
    expect(slid.cells.filter((t) => t !== 0)).toHaveLength(1);
    expect(slid.moves).toEqual([
      { from: cellIndex(0, 0), to: cellIndex(toQ as number, toR as number), tier: 4 },
    ]);
    expect(slid.merges).toEqual([]);
  });

  it("does not modify its input", () => {
    const cells = board([
      [0, 0, 1],
      [0, 1, 1],
    ]);
    const copy = [...cells];
    slideBoard(cells, 5);
    expect(cells).toEqual(copy);
  });

  it("reports an unchanged board as not changed", () => {
    const packed = board([
      [0, -2, 1],
      [0, -1, 2],
    ]);
    const slid = slideBoard(packed, 5);
    expect(slid.changed).toBe(false);
    expect(slid.cells).toEqual(packed);
    expect(slideBoard(board([]), 3).changed).toBe(false);
    expect(
      slideBoard(
        board([
          [0, -2, 1],
          [0, -1, 1],
        ]),
        5,
      ).changed,
    ).toBe(true);
  });

  it("merges along the length-5 middle column, front first", () => {
    const column = board([
      [0, -2, 1],
      [0, -1, 1],
      [0, 0, 1],
      [0, 1, 1],
      [0, 2, 1],
    ]);
    const slid = slideBoard(column, 5);
    expect([-2, -1, 0, 1, 2].map((r) => at(slid.cells, 0, r))).toEqual([2, 2, 1, 0, 0]);
    expect(slid.gain).toBe(8);
    expect(slid.merges).toEqual([
      { from: [cellIndex(0, -2), cellIndex(0, -1)], to: cellIndex(0, -2), tier: 2, gain: 4 },
      { from: [cellIndex(0, 0), cellIndex(0, 1)], to: cellIndex(0, -1), tier: 2, gain: 4 },
    ]);
    expect(slid.moves).toEqual([{ from: cellIndex(0, 2), to: cellIndex(0, 0), tier: 1 }]);
  });

  it("merges along a length-4 and a length-3 line", () => {
    const four = slideBoard(
      board([
        [1, -2, 3],
        [1, -1, 3],
        [1, 0, 3],
        [1, 1, 3],
      ]),
      5,
    );
    expect([-2, -1, 0, 1].map((r) => at(four.cells, 1, r))).toEqual([4, 4, 0, 0]);
    const three = slideBoard(
      board([
        [2, -2, 5],
        [2, -1, 5],
        [2, 0, 5],
      ]),
      5,
    );
    expect([-2, -1, 0].map((r) => at(three.cells, 2, r))).toEqual([6, 5, 0]);
    // The other way along the same line the merge order flips.
    const back = slideBoard(
      board([
        [2, -2, 5],
        [2, -1, 5],
        [2, 0, 5],
      ]),
      2,
    );
    expect([-2, -1, 0].map((r) => at(back.cells, 2, r))).toEqual([0, 5, 6]);
  });

  it("slides every line of the board independently", () => {
    const cells = board([
      [-2, 2, 1],
      [-1, 1, 1],
      [0, 0, 1],
      [1, -1, 1],
      [2, -2, 1],
    ]);
    // These five tiles are one line along NE: they merge pairwise toward the NE edge.
    const slid = slideBoard(cells, 0);
    expect(at(slid.cells, 2, -2)).toBe(2);
    expect(at(slid.cells, 1, -1)).toBe(2);
    expect(at(slid.cells, 0, 0)).toBe(1);
    // Along the perpendicular direction each tile is on a different line and just slides.
    const apart = slideBoard(cells, 2);
    expect(apart.merges).toEqual([]);
    expect(apart.cells.filter((t) => t === 1)).toHaveLength(5);
  });

  it("is symmetric under rotating the board", () => {
    const tiers = [0, 1, 1, 2, 0, 3, 3, 3, 0, 1, 2, 2, 0, 0, 1, 4, 4, 0, 1];
    for (const direction of DIRECTIONS) {
      const slid = slideBoard(tiers, direction);
      const turned = new Array<number>(19).fill(0);
      CELLS.forEach((_, i) => {
        turned[rotateCell(i, 1)] = tiers[i] as number;
      });
      const turnedSlide = slideBoard(turned, DIRECTIONS[(direction + 1) % 6] as 0);
      slid.cells.forEach((tier, i) => {
        expect(turnedSlide.cells[rotateCell(i, 1)]).toBe(tier);
      });
      expect(turnedSlide.gain).toBe(slid.gain);
      expect(turnedSlide.merges).toHaveLength(slid.merges.length);
    }
    expect(LINES).toHaveLength(6);
  });

  it("slides the opposite direction onto the opposite edge", () => {
    const cells = board([
      [0, -1, 2],
      [1, 0, 3],
    ]);
    for (const direction of DIRECTIONS) {
      const there = slideBoard(cells, direction);
      expect(there.cells.filter((t) => t !== 0).sort()).toEqual([2, 3]);
    }
  });
});
