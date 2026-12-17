import { describe, expect, it } from "vitest";
import {
  faceCounts,
  hasRolled,
  longestRun,
  maxOfAKind,
  rollDice,
  rollDie,
  rollHand,
  startHand,
  sumDice,
  toggleHold,
} from "../dice";
import { createSheet, fillRow, isComplete, isFilled, openRows, sheetTotal } from "../scoresheet";

const { createRng } = await import("@web-games/kit");

describe("dice roller", () => {
  it("rolls inside the faces, repeatably for a seed, and covers every face", () => {
    const rng = createRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 200; i += 1) seen.add(rollDie(rng));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rollDice(5, createRng(8))).toEqual(rollDice(5, createRng(8)));
    expect(rollDice(4, createRng(8), 20).every((v) => v >= 1 && v <= 20)).toBe(true);
    expect(() => rollDie(rng, 1)).toThrow(RangeError);
  });

  it("keeps held dice across rolls and counts rolls", () => {
    const rng = createRng(2);
    let hand = startHand(5, 3);
    expect(hasRolled(hand)).toBe(false);
    expect(() => toggleHold(hand, 0)).toThrow("roll the dice first");
    hand = rollHand(hand, rng);
    expect(hasRolled(hand)).toBe(true);
    expect(hand.rollsLeft).toBe(2);
    hand = toggleHold(hand, 1);
    hand = toggleHold(hand, 3);
    const kept = [hand.values[1], hand.values[3]];
    for (let i = 0; i < 2; i += 1) {
      hand = rollHand(hand, rng);
      expect([hand.values[1], hand.values[3]]).toEqual(kept);
    }
    expect(hand.rollsLeft).toBe(0);
    expect(() => rollHand(hand, rng)).toThrow("no rolls left");
    expect(toggleHold(hand, 1).held[1]).toBe(false);
    expect(() => toggleHold(hand, 9)).toThrow(RangeError);
    expect(() => toggleHold(hand, 0.5)).toThrow(RangeError);
  });

  it("validates a new hand", () => {
    expect(() => startHand(0, 3)).toThrow();
    expect(() => startHand(5, 0)).toThrow();
    expect(startHand().values).toHaveLength(5);
  });

  it("counts faces, groups and runs", () => {
    expect(faceCounts([1, 1, 6, 3, 3, 3])).toEqual([2, 0, 3, 0, 0, 1]);
    expect(faceCounts([9, 0, 2])).toEqual([0, 1, 0, 0, 0, 0]);
    expect(sumDice([1, 2, 3])).toBe(6);
    expect(maxOfAKind([2, 2, 5, 2, 1])).toBe(3);
    expect(maxOfAKind([])).toBe(0);
    expect(longestRun([1, 2, 3, 4, 6])).toBe(4);
    expect(longestRun([1, 1, 3, 3, 5])).toBe(1);
    expect(longestRun([])).toBe(0);
  });
});

describe("scoresheet", () => {
  it("fills each row once and totals with an optional bonus", () => {
    let sheet = createSheet(["a", "b", "c"] as const);
    expect(openRows(sheet)).toEqual(["a", "b", "c"]);
    expect(isComplete(sheet)).toBe(false);
    sheet = fillRow(sheet, "b", 0);
    expect(isFilled(sheet, "b")).toBe(true);
    expect(isFilled(sheet, "a")).toBe(false);
    expect(() => fillRow(sheet, "b", 5)).toThrow("already filled");
    expect(() => fillRow(sheet, "z" as "a", 5)).toThrow('no row "z"');
    sheet = fillRow(fillRow(sheet, "a", 10), "c", 7);
    expect(isComplete(sheet)).toBe(true);
    expect(sheetTotal(sheet)).toBe(17);
    expect(sheetTotal(sheet, (e) => ((e.a ?? 0) >= 10 ? 5 : 0))).toBe(22);
    expect(sheetTotal(createSheet(["a"] as const))).toBe(0);
  });

  it("rejects empty or duplicate rows", () => {
    expect(() => createSheet([])).toThrow("distinct");
    expect(() => createSheet(["a", "a"])).toThrow("distinct");
  });
});
