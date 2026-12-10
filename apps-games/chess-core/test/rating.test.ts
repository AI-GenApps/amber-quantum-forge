import { describe, expect, it } from "vitest";
import {
  K_EARLY,
  K_EARLY_GAMES,
  K_LATER,
  OPPONENT_RATINGS,
  RATING_FLOOR,
  START_RATING,
} from "../src/economy";
import {
  applyRated,
  applyResult,
  expectedScore,
  initialRating,
  isRated,
  kFactor,
  roundHalfAway,
  type Score,
} from "../src/progress/rating";

describe("expectedScore", () => {
  it.each([
    [800, 800, 0.5],
    [1000, 600, 0.9091],
    [600, 1000, 0.0909],
    [1200, 1000, 0.7597],
    [1000, 1200, 0.2403],
    [800, 2000, 0.001],
  ])("rating %i against %i expects %f", (rating, opponent, expected) => {
    expect(expectedScore(rating, opponent)).toBeCloseTo(expected, 3);
  });

  it("is symmetric: the two expectations add up to one", () => {
    for (const [a, b] of [
      [800, 1350],
      [100, 2000],
      [1700, 1700],
    ] as const) {
      expect(expectedScore(a, b) + expectedScore(b, a)).toBeCloseTo(1, 10);
    }
  });
});

describe("applyResult", () => {
  const table: Array<[string, number, number, number, Score, number]> = [
    ["equal win at K 32", 800, 0, 800, 1, 816],
    ["equal draw at K 32", 800, 0, 800, 0.5, 800],
    ["equal loss at K 32", 800, 0, 800, 0, 784],
    ["equal win at K 20", 800, 20, 800, 1, 810],
    ["equal loss at K 20", 800, 20, 800, 0, 790],
    ["win against Pip from 800", 800, 0, 600, 1, 808],
    ["win against Cordelia from 800", 800, 0, 2000, 1, 832],
    ["loss against Cordelia from 800", 800, 0, 2000, 0, 800],
    ["loss against Pip from 800", 800, 0, 600, 0, 776],
  ];

  it.each(table)("%s", (_label, rating, games, opponent, score, expected) => {
    const update = applyResult(rating, games, opponent, score);
    expect(update.rating).toBe(expected);
    expect(update.delta).toBe(expected - rating);
    expect(update.games).toBe(games + 1);
  });

  it("keeps a rated loss at the floor at 100", () => {
    const update = applyResult(RATING_FLOOR, 50, RATING_FLOOR, 0);
    expect(update.rating).toBe(RATING_FLOOR);
    expect(update.delta).toBe(0);
    expect(applyResult(105, 5, 105, 0).rating).toBe(RATING_FLOOR);
  });

  it("always returns an integer", () => {
    for (const opponent of Object.values(OPPONENT_RATINGS)) {
      for (const score of [0, 0.5, 1] as const) {
        expect(Number.isInteger(applyResult(937, 3, opponent, score).rating)).toBe(true);
      }
    }
  });
});

describe("K schedule", () => {
  it("uses K 32 for the first 20 rated games and 20 afterwards", () => {
    expect(K_EARLY).toBe(32);
    expect(K_LATER).toBe(20);
    expect(K_EARLY_GAMES).toBe(20);
    expect(kFactor(0)).toBe(32);
    expect(kFactor(19)).toBe(32);
    expect(kFactor(20)).toBe(20);
    expect(kFactor(500)).toBe(20);
  });

  it("switches after exactly twenty rated games", () => {
    let state = initialRating();
    const deltas: number[] = [];
    for (let game = 0; game < 22; game++) {
      const next = applyRated(state, state.rating, 1);
      deltas.push(next.delta);
      state = next;
    }
    expect(deltas.slice(0, 20).every((delta) => delta >= 15)).toBe(true);
    expect(deltas.slice(20).every((delta) => delta <= 10)).toBe(true);
    expect(state.ratedGames).toBe(22);
  });
});

describe("rounding", () => {
  it.each([
    [2.5, 3],
    [-2.5, -3],
    [0.5, 1],
    [-0.5, -1],
    [2.4, 2],
    [-2.4, -2],
    [0, 0],
    [-0.2, 0],
  ])("rounds %f half away from zero to %f", (value, expected) => {
    expect(roundHalfAway(value)).toBe(expected);
    expect(Object.is(roundHalfAway(value), -0)).toBe(false);
  });
});

describe("rated game rule", () => {
  it("rates only AI games with no hint and no takeback", () => {
    expect(isRated({ vsAi: true, hintsUsed: 0, takebacks: 0 })).toBe(true);
    expect(isRated({ vsAi: true, hintsUsed: 1, takebacks: 0 })).toBe(false);
    expect(isRated({ vsAi: true, hintsUsed: 0, takebacks: 1 })).toBe(false);
    expect(isRated({ vsAi: false, hintsUsed: 0, takebacks: 0 })).toBe(false);
  });
});

describe("peak tracking", () => {
  it("starts at the starting rating and follows the highest rating", () => {
    let state = initialRating();
    expect(state).toEqual({ rating: START_RATING, ratedGames: 0, peak: START_RATING });
    state = applyRated(state, 1000, 1);
    const peak = state.rating;
    expect(state.peak).toBe(peak);
    state = applyRated(state, 600, 0);
    state = applyRated(state, 600, 0);
    expect(state.rating).toBeLessThan(peak);
    expect(state.peak).toBe(peak);
  });

  it("never drops below the floor over a long losing streak", () => {
    let state = initialRating();
    for (let game = 0; game < 200; game++) state = applyRated(state, 600, 0);
    expect(state.rating).toBe(RATING_FLOOR);
    expect(state.peak).toBe(START_RATING);
  });
});
