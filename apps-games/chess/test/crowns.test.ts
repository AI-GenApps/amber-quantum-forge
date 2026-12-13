import { describe, expect, it } from "vitest";
import {
  bestOf,
  type CrownInput,
  type Crowns,
  compareTier,
  computeCrowns,
  crownFromRank,
  crownRank,
  NO_CROWNS,
  PLATINUM_CROWN,
} from "../src/game/crowns";

const win = (overrides: Partial<CrownInput> = {}): CrownInput => ({
  won: true,
  hintsUsed: 0,
  undosUsed: 0,
  timed: false,
  assisted: false,
  ...overrides,
});

const gold = (count: 0 | 1 | 2 | 3): Crowns => ({ tier: "gold", gold: count });

describe("computeCrowns", () => {
  it("gives 3 gold crowns for a clean untimed win", () => {
    expect(computeCrowns(win())).toEqual(gold(3));
  });

  it("deducts one crown per hint", () => {
    expect(computeCrowns(win({ hintsUsed: 1 }))).toEqual(gold(2));
    expect(computeCrowns(win({ hintsUsed: 2 }))).toEqual(gold(1));
    expect(computeCrowns(win({ hintsUsed: 3 }))).toEqual(gold(0));
  });

  it("deducts one crown per undo", () => {
    expect(computeCrowns(win({ undosUsed: 1 }))).toEqual(gold(2));
    expect(computeCrowns(win({ undosUsed: 3 }))).toEqual(gold(0));
  });

  it("deducts hints and undos together", () => {
    expect(computeCrowns(win({ hintsUsed: 1, undosUsed: 1 }))).toEqual(gold(1));
    expect(computeCrowns(win({ hintsUsed: 2, undosUsed: 1 }))).toEqual(gold(0));
  });

  it("never goes below zero crowns but still records the win", () => {
    expect(computeCrowns(win({ hintsUsed: 3, undosUsed: 9 }))).toEqual(gold(0));
    expect(computeCrowns(win({ hintsUsed: 50 }))).toEqual({ tier: "gold", gold: 0 });
  });

  it("awards Platinum for a timed win with no hints and no undos", () => {
    expect(computeCrowns(win({ timed: true }))).toEqual(PLATINUM_CROWN);
    expect(computeCrowns(win({ timed: true })).tier).toBe("platinum");
  });

  it("does not award Platinum on untimed games", () => {
    expect(computeCrowns(win({ timed: false })).tier).toBe("gold");
  });

  it("falls back to gold crowns when a timed win used a hint or an undo", () => {
    expect(computeCrowns(win({ timed: true, hintsUsed: 1 }))).toEqual(gold(2));
    expect(computeCrowns(win({ timed: true, undosUsed: 1 }))).toEqual(gold(2));
    expect(computeCrowns(win({ timed: true, hintsUsed: 1, undosUsed: 2 }))).toEqual(gold(0));
  });

  it("awards nothing for a loss or a draw", () => {
    expect(computeCrowns(win({ won: false }))).toEqual(NO_CROWNS);
    expect(computeCrowns(win({ won: false, timed: true }))).toEqual(NO_CROWNS);
    expect(computeCrowns(win({ won: false, hintsUsed: 0, undosUsed: 0 }))).toEqual(NO_CROWNS);
  });

  it("awards nothing when the evaluation bar was used", () => {
    expect(computeCrowns(win({ assisted: true }))).toEqual(NO_CROWNS);
    expect(computeCrowns(win({ assisted: true, timed: true }))).toEqual(NO_CROWNS);
    expect(computeCrowns(win({ assisted: true, won: false }))).toEqual(NO_CROWNS);
  });

  it("treats bad counters as zero", () => {
    expect(computeCrowns(win({ hintsUsed: -2 }))).toEqual(gold(3));
    expect(computeCrowns(win({ hintsUsed: Number.NaN, timed: true }))).toEqual(PLATINUM_CROWN);
    expect(computeCrowns(win({ undosUsed: 1.9 }))).toEqual(gold(2));
  });
});

describe("tier ordering", () => {
  const ladder: Crowns[] = [NO_CROWNS, gold(0), gold(1), gold(2), gold(3), PLATINUM_CROWN];

  it("ranks Platinum > 3 > 2 > 1 > 0 Gold > no win", () => {
    for (let i = 1; i < ladder.length; i++) {
      expect(compareTier(ladder[i] as Crowns, ladder[i - 1] as Crowns)).toBeGreaterThan(0);
      expect(compareTier(ladder[i - 1] as Crowns, ladder[i] as Crowns)).toBeLessThan(0);
    }
  });

  it("compares equal tiers as equal", () => {
    expect(compareTier(gold(2), gold(2))).toBe(0);
    expect(compareTier(PLATINUM_CROWN, PLATINUM_CROWN)).toBe(0);
    expect(compareTier(NO_CROWNS, NO_CROWNS)).toBe(0);
  });

  it("ranks Platinum above a perfect gold win", () => {
    expect(compareTier(PLATINUM_CROWN, gold(3))).toBeGreaterThan(0);
  });

  it("round-trips ranks", () => {
    ladder.forEach((crowns, rank) => {
      expect(crownRank(crowns)).toBe(rank);
      expect(crownFromRank(rank)).toEqual(crowns);
    });
    expect(crownFromRank(-3)).toEqual(NO_CROWNS);
    expect(crownFromRank(99)).toEqual(PLATINUM_CROWN);
  });
});

describe("bestOf", () => {
  it("keeps the better of the stored and the new award", () => {
    expect(bestOf(gold(1), gold(2))).toEqual(gold(2));
    expect(bestOf(gold(3), gold(1))).toEqual(gold(3));
    expect(bestOf(gold(3), PLATINUM_CROWN)).toEqual(PLATINUM_CROWN);
    expect(bestOf(PLATINUM_CROWN, gold(3))).toEqual(PLATINUM_CROWN);
  });

  it("takes the new award when nothing was saved", () => {
    expect(bestOf(null, gold(0))).toEqual(gold(0));
    expect(bestOf(undefined, NO_CROWNS)).toEqual(NO_CROWNS);
  });

  it("prefers a win with zero crowns over no win", () => {
    expect(bestOf(NO_CROWNS, gold(0))).toEqual(gold(0));
    expect(bestOf(gold(0), NO_CROWNS)).toEqual(gold(0));
  });

  it("never lowers a saved best", () => {
    let best: Crowns | null = null;
    for (const result of [gold(1), NO_CROWNS, gold(3), gold(2), PLATINUM_CROWN, gold(3)]) {
      best = bestOf(best, result);
    }
    expect(best).toEqual(PLATINUM_CROWN);
  });
});
