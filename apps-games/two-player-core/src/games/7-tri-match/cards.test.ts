import { describe, expect, it } from "vitest";
import {
  cardFrom,
  DECK_SIZE,
  featuresOf,
  findTrios,
  hasTrio,
  isCardId,
  isTrio,
  SHAPES,
} from "./index";

describe("7 tri-match: cards", () => {
  it("has 81 distinct cards that round-trip through their features", () => {
    const seen = new Set<string>();
    for (let id = 0; id < DECK_SIZE; id += 1) {
      const features = featuresOf(id);
      expect(cardFrom(features)).toBe(id);
      seen.add(JSON.stringify(features));
    }
    expect(seen.size).toBe(81);
    expect(featuresOf(0)).toEqual({ shape: SHAPES[0], tint: "coral", count: 1, fill: "outline" });
  });

  it("accepts ids 0 to 80 only", () => {
    expect(isCardId(0)).toBe(true);
    expect(isCardId(80)).toBe(true);
    for (const bad of [-1, 81, 1.5, "3", null, Number.NaN]) expect(isCardId(bad)).toBe(false);
  });

  it("calls a group a trio when every feature is all-same or all-different", () => {
    // Same shape, tint and fill, three different counts.
    const mk = (count: 1 | 2 | 3) =>
      cardFrom({ shape: "star", tint: "teal", count, fill: "solid" });
    expect(isTrio(mk(1), mk(2), mk(3))).toBe(true);
    // Two counts equal and one different breaks the count feature.
    const dup = cardFrom({ shape: "star", tint: "teal", count: 1, fill: "solid" });
    const other = cardFrom({ shape: "star", tint: "teal", count: 2, fill: "solid" });
    expect(isTrio(dup, dup, other)).toBe(false);
    expect(isTrio(dup, other, dup)).toBe(false);
  });

  it("completes every pair of cards to exactly one trio", () => {
    const all = Array.from({ length: DECK_SIZE }, (_, id) => id);
    // 81 choose 2 pairs, each with exactly one third card: 3240 pairs / 3 = 1080 trios.
    expect(findTrios(all)).toHaveLength(1080);
  });

  it("finds trios by table index and reports an empty table as having none", () => {
    expect(findTrios([])).toEqual([]);
    expect(hasTrio([0, 1])).toBe(false);
    const cards = [0, 1, 2];
    expect(findTrios(cards)).toEqual([[0, 1, 2]]);
    expect(hasTrio(cards)).toBe(true);
  });
});
