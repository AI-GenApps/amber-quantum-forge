import { describe, expect, it } from "vitest";
import { applyElo, expectedScore, kFactor, matchWindow } from "./elo";

describe("elo", () => {
  it("uses K=32 below 30 rated games and K=20 from 30", () => {
    expect(kFactor(0)).toBe(32);
    expect(kFactor(29)).toBe(32);
    expect(kFactor(30)).toBe(20);
    expect(kFactor(500)).toBe(20);
  });

  it("expected score is 0.5 for equal ratings and 0.76 at +200", () => {
    expect(expectedScore(1200, 1200)).toBe(0.5);
    expect(expectedScore(1400, 1200)).toBeCloseTo(0.7597, 4);
  });

  it("equal provisional players: winner +16, loser -16", () => {
    const out = applyElo({ rating: 1200, games: 0 }, { rating: 1200, games: 0 }, "1-0");
    expect(out.white).toEqual({ rating: 1216, games: 1, delta: 16 });
    expect(out.black).toEqual({ rating: 1184, games: 1, delta: -16 });
  });

  it("draw between equal ratings changes nothing; a draw against a stronger player gains", () => {
    const equal = applyElo({ rating: 1500, games: 40 }, { rating: 1500, games: 40 }, "1/2-1/2");
    expect(equal.white.delta).toBe(0);
    const upset = applyElo({ rating: 1000, games: 5 }, { rating: 1400, games: 5 }, "1/2-1/2");
    // E = 1 / (1 + 10^(400/400)) = 0.0909; 32 * (0.5 - 0.0909) = 13.09 -> +13
    expect(upset.white.delta).toBe(13);
    expect(upset.black.delta).toBe(-13);
  });

  it("each side uses its own K and the pre-game opponent rating", () => {
    const out = applyElo({ rating: 1200, games: 0 }, { rating: 1200, games: 100 }, "1-0");
    expect(out.white.delta).toBe(16); // K32
    expect(out.black.delta).toBe(-10); // K20
  });

  it("never drops below the floor of 100", () => {
    const out = applyElo({ rating: 110, games: 0 }, { rating: 110, games: 0 }, "0-1");
    // 110 - 16 = 94, clamped.
    expect(out.white.rating).toBe(100);
  });

  it("the matchmaking window widens 50 per 5 s and caps at 1000", () => {
    const w = (age: number) => matchWindow(age, 100, 50, 5000, 1000);
    expect(w(0)).toBe(100);
    expect(w(4999)).toBe(100);
    expect(w(5000)).toBe(150);
    expect(w(30_000)).toBe(400);
    expect(w(10 * 60_000)).toBe(1000);
  });
});
