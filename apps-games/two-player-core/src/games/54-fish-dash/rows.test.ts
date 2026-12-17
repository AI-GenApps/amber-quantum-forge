import { describe, expect, it } from "vitest";
import {
  BLOCK_W_MAX,
  BLOCK_W_MIN,
  FIRST_ROW,
  MAX_REACH,
  MIN_FREE_SPAN,
  ROW_LIMIT,
  ROW_SPACING_MAX,
  ROW_SPACING_MIN,
} from "./constants";
import { makeRng } from "./helpers.testkit";
import { freeSpans, generateRows, makeRow, reachBetween, usableSpan } from "./rows";

describe("54 fish dash: free water", () => {
  it("is the whole lane without blocks", () => {
    expect(freeSpans([])).toEqual([{ a: 0, b: 100 }]);
  });

  it("lists the gaps between blocks and merges overlapping blocks", () => {
    expect(
      freeSpans([
        { x0: 60, x1: 75 },
        { x0: 10, x1: 30 },
        { x0: 25, x1: 40 },
      ]),
    ).toEqual([
      { a: 0, b: 10 },
      { a: 40, b: 60 },
      { a: 75, b: 100 },
    ]);
  });

  it("has no gap at an edge a block touches", () => {
    expect(
      freeSpans([
        { x0: 0, x1: 20 },
        { x0: 80, x1: 100 },
      ]),
    ).toEqual([{ a: 20, b: 80 }]);
  });

  it("shrinks a span by the fish radius and the margin where the fish centre may be", () => {
    expect(usableSpan({ a: 10, b: 50 })).toEqual({ a: 14, b: 46 });
    expect(usableSpan({ a: 10, b: 50 }, 2)).toEqual({ a: 16, b: 44 });
  });

  it("measures the sideways reach between the water of two rows", () => {
    expect(reachBetween([{ a: 0, b: 30 }], [{ a: 20, b: 60 }])).toBe(0);
    expect(reachBetween([{ a: 0, b: 30 }], [{ a: 70, b: 100 }])).toBe(48);
    expect(
      reachBetween(
        [
          { a: 0, b: 30 },
          { a: 60, b: 100 },
        ],
        [{ a: 70, b: 90 }],
      ),
    ).toBe(0);
  });
});

describe("54 fish dash: coral rows", () => {
  it("makes rows from the seed, the same every time", () => {
    expect(generateRows(makeRng(4))).toEqual(generateRows(makeRng(4)));
    expect(generateRows(makeRng(4))).not.toEqual(generateRows(makeRng(5)));
  });

  it.each([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
  ])("follows the rules for 1 to 3 blocks, spacing, free span and reach (seed %s)", (seed) => {
    const rows = generateRows(makeRng(seed));
    expect(rows[0]?.y).toBe(FIRST_ROW);
    expect(rows[rows.length - 1]?.y).toBeGreaterThan(ROW_LIMIT - ROW_SPACING_MAX);
    rows.forEach((row, index) => {
      expect(row.id).toBe(index);
      expect(row.blocks.length).toBeGreaterThanOrEqual(1);
      expect(row.blocks.length).toBeLessThanOrEqual(3);
      for (const block of row.blocks) {
        expect(block.x1 - block.x0).toBeGreaterThanOrEqual(BLOCK_W_MIN - 1e-9);
        expect(block.x1 - block.x0).toBeLessThanOrEqual(BLOCK_W_MAX + 1e-9);
        expect(block.x0).toBeGreaterThanOrEqual(0);
        expect(block.x1).toBeLessThanOrEqual(100);
      }
      expect(Math.max(...row.free.map((s) => s.b - s.a))).toBeGreaterThanOrEqual(MIN_FREE_SPAN);
      const before = rows[index - 1];
      if (before) {
        const spacing = row.y - before.y;
        expect(spacing).toBeGreaterThanOrEqual(ROW_SPACING_MIN);
        expect(spacing).toBeLessThanOrEqual(ROW_SPACING_MAX);
        expect(reachBetween(before.free, row.free)).toBeLessThanOrEqual(MAX_REACH);
      }
    });
  });

  it("falls back to one narrow block when no roll is acceptable", () => {
    const previous = makeRow(makeRng(1), 0, 80, null);
    const row = makeRow(makeRng(2), 1, 130, previous, 0);
    expect(row.blocks).toEqual([{ x0: 0, x1: BLOCK_W_MIN }]);
    expect(row.free).toEqual([{ a: BLOCK_W_MIN, b: 100 }]);
    expect(reachBetween(previous.free, row.free)).toBeLessThanOrEqual(MAX_REACH);
  });
});
