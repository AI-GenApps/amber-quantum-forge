import { describe, expect, it } from "vitest";
import { formatScore, type Score, toWhite, winPercent } from "../../src/engine/score";

const cp = (value: number): Score => ({ kind: "cp", value });
const mate = (value: number): Score => ({ kind: "mate", value });

describe("toWhite", () => {
  it("keeps scores as they are when White is to move", () => {
    expect(toWhite(cp(34), 0)).toEqual(cp(34));
    expect(toWhite(mate(3), 0)).toEqual(mate(3));
  });

  it("negates scores when Black is to move", () => {
    expect(toWhite(cp(34), 1)).toEqual(cp(-34));
    expect(toWhite(cp(-120), 1)).toEqual(cp(120));
    expect(toWhite(mate(3), 1)).toEqual(mate(-3));
    expect(toWhite(mate(-2), 1)).toEqual(mate(2));
  });

  it("never produces negative zero", () => {
    expect(Object.is(toWhite(cp(0), 1).value, 0)).toBe(true);
    expect(Object.is(toWhite(mate(0), 1).value, 0)).toBe(true);
  });

  it("does not mutate its input", () => {
    const score = cp(10);
    toWhite(score, 1);
    expect(score).toEqual(cp(10));
  });
});

describe("winPercent", () => {
  it("is exactly 100 / (1 + exp(-0.00368208 * cp))", () => {
    for (const value of [-1500, -800, -140, -1, 0, 1, 34, 140, 400, 1500]) {
      expect(winPercent(cp(value))).toBe(100 / (1 + Math.exp(-0.00368208 * value)));
    }
  });

  it("is 50 at equality and symmetric around it", () => {
    expect(winPercent(cp(0))).toBe(50);
    expect(winPercent(cp(250)) + winPercent(cp(-250))).toBeCloseTo(100, 10);
  });

  it("grows with the score and stays inside 0..100", () => {
    expect(winPercent(cp(100))).toBeGreaterThan(winPercent(cp(50)));
    expect(winPercent(cp(100000))).toBeLessThanOrEqual(100);
    expect(winPercent(cp(-100000))).toBeGreaterThanOrEqual(0);
  });

  it("maps a mate for White to 100 and a mate for Black to 0", () => {
    expect(winPercent(mate(1))).toBe(100);
    expect(winPercent(mate(7))).toBe(100);
    expect(winPercent(mate(-1))).toBe(0);
    expect(winPercent(mate(-7))).toBe(0);
  });
});

describe("formatScore", () => {
  it.each([
    [cp(140), "+1.4"],
    [cp(-80), "-0.8"],
    [cp(0), "0.0"],
    [cp(4), "0.0"],
    [cp(-4), "0.0"],
    [cp(5), "+0.1"],
    [cp(-5), "-0.1"],
    [cp(34), "+0.3"],
    [cp(1000), "+10.0"],
    [cp(-1234), "-12.3"],
    [mate(3), "M3"],
    [mate(1), "M1"],
    [mate(-3), "-M3"],
    [mate(-12), "-M12"],
  ])("formats %j as %s", (score, text) => {
    expect(formatScore(score)).toBe(text);
  });

  it("formats a normalised Black-to-move score the same way as a White one", () => {
    expect(formatScore(toWhite(cp(80), 1))).toBe("-0.8");
    expect(formatScore(toWhite(mate(3), 1))).toBe("-M3");
    expect(formatScore(toWhite(mate(-3), 1))).toBe("M3");
  });
});
