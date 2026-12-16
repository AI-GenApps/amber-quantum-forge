import { describe, expect, it } from "vitest";
import { act, finished, fresh, withDice, write } from "./helpers.testkit";
import { CLASSIC_SHEET, core, meta as metadata } from "./index";
import {
  bonusEarned,
  bonusSubtotal,
  isAllDifferent,
  isFiveOfAKind,
  isFullHouse,
  scoreRow,
  sheetScore,
} from "./sheet";
import { describeDiceSheetGame } from "./suite.testkit";

describeDiceSheetGame("10 dice sheet", core, CLASSIC_SHEET);

const score = (row: number, dice: number[]): number => scoreRow(CLASSIC_SHEET, row, dice);
const ROW = {
  ones: 0,
  sixes: 5,
  three: 6,
  four: 7,
  house: 8,
  small: 9,
  large: 10,
  five: 11,
  chance: 12,
};

describe("10 dice sheet: scoring", () => {
  it("has thirteen rows and the upper bonus of 35 at 63", () => {
    expect(CLASSIC_SHEET.rows).toHaveLength(13);
    expect(CLASSIC_SHEET.bonus).toEqual({ rows: [0, 1, 2, 3, 4, 5], threshold: 63, points: 35 });
  });

  it("counts the face in the upper rows", () => {
    expect(score(ROW.ones, [1, 1, 3, 4, 1])).toBe(3);
    expect(score(ROW.sixes, [6, 6, 3, 4, 1])).toBe(12);
    expect(score(2, [4, 5, 6, 1, 2])).toBe(0);
    expect(score(3, [4, 4, 4, 4, 2])).toBe(16);
  });

  it("scores three and four of a kind as the sum of all dice", () => {
    expect(score(ROW.three, [3, 3, 3, 5, 6])).toBe(20);
    expect(score(ROW.three, [3, 3, 4, 5, 6])).toBe(0);
    expect(score(ROW.four, [2, 2, 2, 2, 6])).toBe(14);
    expect(score(ROW.four, [2, 2, 2, 3, 6])).toBe(0);
    expect(score(ROW.three, [4, 4, 4, 4, 4])).toBe(20);
  });

  it("scores a full house 25 and not five of a kind", () => {
    expect(score(ROW.house, [2, 2, 5, 5, 5])).toBe(25);
    expect(score(ROW.house, [2, 2, 5, 5, 6])).toBe(0);
    expect(score(ROW.house, [4, 4, 4, 4, 4])).toBe(0);
    expect(isFullHouse([1, 1, 1, 2, 2])).toBe(true);
    expect(isFullHouse([1, 1, 1, 1, 2])).toBe(false);
  });

  it("scores runs 30 and 40", () => {
    expect(score(ROW.small, [1, 2, 3, 4, 6])).toBe(30);
    expect(score(ROW.small, [2, 3, 4, 5, 5])).toBe(30);
    expect(score(ROW.small, [1, 2, 3, 5, 6])).toBe(0);
    expect(score(ROW.large, [2, 3, 4, 5, 6])).toBe(40);
    expect(score(ROW.large, [1, 2, 3, 4, 6])).toBe(0);
    expect(score(ROW.small, [1, 2, 3, 4, 5])).toBe(30);
  });

  it("scores five of a kind 50 and chance as the sum", () => {
    expect(score(ROW.five, [6, 6, 6, 6, 6])).toBe(50);
    expect(score(ROW.five, [6, 6, 6, 6, 5])).toBe(0);
    expect(isFiveOfAKind([1, 1, 1, 1, 1])).toBe(true);
    expect(score(ROW.chance, [1, 2, 3, 4, 6])).toBe(16);
  });

  it("knows all different", () => {
    expect(isAllDifferent([1, 2, 3, 4, 5])).toBe(true);
    expect(isAllDifferent([1, 2, 3, 4, 4])).toBe(false);
  });

  it("rejects a row that does not exist", () => {
    expect(() => scoreRow(CLASSIC_SHEET, 13, [1, 1, 1, 1, 1])).toThrow(/no row 13/);
  });

  it("adds the bonus only at 63 or more", () => {
    const upper = (values: number[]) => [...values, ...Array.from({ length: 7 }, () => null)];
    expect(bonusSubtotal(CLASSIC_SHEET, upper([3, 6, 9, 12, 15, 18]))).toBe(63);
    expect(bonusEarned(CLASSIC_SHEET, upper([3, 6, 9, 12, 15, 18]))).toBe(35);
    expect(bonusEarned(CLASSIC_SHEET, upper([3, 6, 9, 12, 15, 17]))).toBe(0);
    expect(sheetScore(CLASSIC_SHEET, upper([3, 6, 9, 12, 15, 18]))).toBe(98);
  });
});

describe("10 dice sheet: the match result counts the bonus", () => {
  it("lets the bonus decide a match", () => {
    const withBonus = [3, 6, 9, 12, 15, 18, ...Array.from({ length: 7 }, () => 0)];
    const higherRows = [3, 6, 9, 12, 15, 17, 30, ...Array.from({ length: 6 }, () => 0)];
    const state = finished(core, CLASSIC_SHEET, withBonus, higherRows);
    expect(core.score?.(state)).toEqual({ p1: 98, p2: 92 });
    expect(core.outcome(state)?.winner).toBe("p1");
  });

  it("shows the upper counter in the view", () => {
    let state = write(core, fresh(core), 5, [6, 6, 6, 1, 2]);
    state = act(core, withDice(state, [1, 2, 3, 4, 5]), "p2", { type: "score", row: 0 });
    const view = core.view(state, "p1");
    expect(view.upper).toEqual({ p1: 18, p2: 1 });
  });
});

describe("10 dice sheet: metadata", () => {
  it("names the game", () => {
    expect(metadata).toEqual({
      id: 10,
      slug: "dice-sheet",
      name: "Dice Sheet",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("10-dice-sheet");
    expect(core.bot).toBeDefined();
  });
});
