import { describe, expect, it } from "vitest";
import { parseFen } from "../../src/fen";
import { dailyPosition, dailySeed, normalizeDailyDate, scoreDaily } from "../../src/training/daily";
import { GENERATOR_VERSION, tierConfig } from "../../src/training/tiers";

const GOLDEN_DATE = "2026-12-13";
const GOLDEN_FEN = "4n3/3k2p1/8/p1R5/P3B3/2b3P1/3P4/4K3 b - - 0 1";
const GOLDEN_SEED = 2308059073;

describe("daily challenge", () => {
  it("keeps the golden position stable (change GENERATOR_VERSION on purpose, never by accident)", () => {
    expect(GENERATOR_VERSION).toBe(1);
    expect(dailySeed(GOLDEN_DATE)).toBe(GOLDEN_SEED);
    expect(dailyPosition(GOLDEN_DATE).fen).toBe(GOLDEN_FEN);
  });

  it("is identical for the same date in either spelling", () => {
    expect(dailyPosition("20261213")).toEqual(dailyPosition("2026-12-13"));
    expect(dailySeed("20261213")).toBe(dailySeed("2026-12-13"));
  });

  it("uses the Hard tier", () => {
    const position = dailyPosition("2027-01-02");
    const hard = tierConfig("hard");
    expect(position.tier).toBe("hard");
    expect(position.pieces).toBeGreaterThanOrEqual(hard.minPieces);
    expect(position.pieces).toBeLessThanOrEqual(hard.maxPieces);
    expect(position.studySeconds).toBe(hard.studySeconds);
    expect(parseFen(position.fen).ok).toBe(true);
  });

  it("differs from day to day", () => {
    const fens = new Set<string>();
    for (let day = 1; day <= 28; day++) {
      fens.add(dailyPosition(`2027-02-${String(day).padStart(2, "0")}`).fen);
    }
    expect(fens.size).toBeGreaterThan(24);
  });

  it("normalises and validates dates", () => {
    expect(normalizeDailyDate("2026-12-13")).toBe("20261213");
    expect(normalizeDailyDate("20261213")).toBe("20261213");
    expect(normalizeDailyDate("2028-02-29")).toBe("20280229");
    for (const bad of ["2026-02-30", "2027-02-29", "2026-13-01", "26-12-13", "", "yesterday"]) {
      expect(normalizeDailyDate(bad)).toBeNull();
    }
    expect(() => dailySeed("2026-02-30")).toThrow(RangeError);
    expect(() => dailyPosition("nope")).toThrow(RangeError);
  });

  it("scores a perfect submission 100 and an empty board 0", () => {
    const { placement } = dailyPosition(GOLDEN_DATE);
    expect(scoreDaily(GOLDEN_DATE, placement)).toBe(100);
    expect(scoreDaily(GOLDEN_DATE, "8/8/8/8/8/8/8/8")).toBe(0);
  });

  it("scores partial and over-full submissions", () => {
    expect(scoreDaily(GOLDEN_DATE, "4n3/3k2p1/8/p1R5/P3B3/2b3P1/3P4/4K3")).toBe(100);
    const withoutKnight = "8/3k2p1/8/p1R5/P3B3/2b3P1/3P4/4K3";
    expect(scoreDaily(GOLDEN_DATE, withoutKnight)).toBe(Math.round((10 / 11) * 100));
    const withExtra = "4n3/3k2p1/8/p1R5/P3B3/2b3P1/3P4/4K2Q";
    expect(scoreDaily(GOLDEN_DATE, withExtra)).toBe(Math.round((11 / 12) * 100));
  });

  it("returns null for a malformed submission so the server can reject it", () => {
    expect(scoreDaily(GOLDEN_DATE, "garbage")).toBeNull();
    expect(scoreDaily(GOLDEN_DATE, "9/8/8/8/8/8/8/8")).toBeNull();
  });
});
