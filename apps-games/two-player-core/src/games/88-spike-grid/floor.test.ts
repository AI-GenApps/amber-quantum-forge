import { describe, expect, it } from "vitest";
import { STARTS } from "./constants";
import {
  DIRS,
  FALLBACK_STONES,
  flipDir,
  flipTile,
  hasTile,
  inGrid,
  isValidLayout,
  neighbours,
  ownTile,
  rollStones,
  sameTile,
  stepTile,
  worldDir,
} from "./floor";
import { makeRng } from "./helpers.testkit";

describe("88 spike grid: floor", () => {
  it("steps, flips and compares tiles", () => {
    expect(stepTile({ col: 1, row: 1 }, "left")).toEqual({ col: 0, row: 1 });
    expect(stepTile({ col: 1, row: 1 }, "down")).toEqual({ col: 1, row: 2 });
    expect(flipTile({ col: 0, row: 1 })).toEqual({ col: 3, row: 2 });
    expect(flipTile(flipTile({ col: 2, row: 3 }))).toEqual({ col: 2, row: 3 });
    expect(DIRS.map(flipDir)).toEqual(["right", "left", "down", "up"]);
    expect(worldDir("p1", "up")).toBe("up");
    expect(worldDir("p2", "up")).toBe("down");
    expect(ownTile("p2", STARTS.p2)).toEqual(STARTS.p1);
    expect(ownTile("p1", STARTS.p1)).toEqual(STARTS.p1);
    expect(inGrid({ col: 3, row: 0 })).toBe(true);
    expect(inGrid({ col: 4, row: 0 })).toBe(false);
    expect(inGrid({ col: 0, row: -1 })).toBe(false);
    expect(sameTile({ col: 1, row: 2 }, { col: 1, row: 2 })).toBe(true);
    expect(hasTile([{ col: 1, row: 2 }], { col: 2, row: 1 })).toBe(false);
    expect(neighbours({ col: 0, row: 0 })).toHaveLength(2);
    expect(neighbours({ col: 1, row: 1 })).toHaveLength(4);
  });

  it("starts the seats a half turn apart", () => {
    expect(flipTile(STARTS.p1)).toEqual(STARTS.p2);
  });

  it("rejects stones on a start, a closed-off start and a split floor", () => {
    expect(isValidLayout(FALLBACK_STONES)).toBe(true);
    expect(isValidLayout([{ col: 1, row: 3 }])).toBe(false);
    expect(
      isValidLayout([
        { col: 0, row: 3 },
        { col: 2, row: 3 },
        { col: 1, row: 2 },
      ]),
    ).toBe(false);
    expect(
      isValidLayout([
        { col: 0, row: 1 },
        { col: 1, row: 1 },
        { col: 2, row: 1 },
      ]),
    ).toBe(true);
    expect(
      isValidLayout([
        { col: 0, row: 1 },
        { col: 1, row: 1 },
        { col: 2, row: 1 },
        { col: 3, row: 1 },
      ]),
    ).toBe(false);
  });

  it("rolls three valid stones: a half-turn pair and one on the middle rows", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const stones = rollStones(makeRng(seed));
      expect(stones).toHaveLength(3);
      expect(isValidLayout(stones)).toBe(true);
      expect(new Set(stones.map((t) => `${t.col},${t.row}`)).size).toBe(3);
      const [a, b, c] = stones as [(typeof stones)[0], (typeof stones)[0], (typeof stones)[0]];
      expect(sameTile(flipTile(a), b)).toBe(true);
      expect(c.row === 1 || c.row === 2).toBe(true);
    }
  });

  it("rolls the same stones from the same seed and different ones from another", () => {
    expect(rollStones(makeRng(4))).toEqual(rollStones(makeRng(4)));
    const layouts = new Set(
      Array.from({ length: 30 }, (_, i) => JSON.stringify(rollStones(makeRng(i + 1)))),
    );
    expect(layouts.size).toBeGreaterThan(5);
  });

  it("falls back to a fixed valid layout when no roll works", () => {
    const stubborn = { pick: () => ({ col: 1, row: 3 }) } as never;
    expect(rollStones(stubborn)).toBe(FALLBACK_STONES);
  });
});
