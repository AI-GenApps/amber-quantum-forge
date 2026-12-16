import { describe, expect, it } from "vitest";
import { bonusEarned, scoreRow, sheetScore } from "../10-dice-sheet";
import { describeDiceSheetGame } from "../10-dice-sheet/suite.testkit";
import { core, meta as metadata, SHAPES_SHEET } from "./index";

describeDiceSheetGame("89 dice sheet 2", core, SHAPES_SHEET);

const score = (row: number, dice: number[]): number => scoreRow(SHAPES_SHEET, row, dice);
const ROW = { three: 6, four: 7, house: 8, different: 9, five: 10 };

describe("89 dice sheet 2: scoring", () => {
  it("has eleven rows, no bonus, no chance and no runs", () => {
    expect(SHAPES_SHEET.rows.map((r) => r.name)).toEqual([
      "Ones",
      "Twos",
      "Threes",
      "Fours",
      "Fives",
      "Sixes",
      "Three of a kind",
      "Four of a kind",
      "Full house",
      "All different",
      "Five of a kind",
    ]);
    expect(SHAPES_SHEET.bonus).toBeNull();
  });

  it("scores the upper rows and the kinds as sums", () => {
    expect(score(1, [2, 2, 2, 5, 6])).toBe(6);
    expect(score(ROW.three, [3, 3, 3, 5, 6])).toBe(20);
    expect(score(ROW.four, [3, 3, 3, 3, 6])).toBe(18);
    expect(score(ROW.four, [3, 3, 3, 4, 6])).toBe(0);
  });

  it("scores a full house 25, all different 30 and five of a kind 50", () => {
    expect(score(ROW.house, [1, 1, 4, 4, 4])).toBe(25);
    expect(score(ROW.house, [4, 4, 4, 4, 4])).toBe(0);
    expect(score(ROW.different, [1, 2, 3, 4, 6])).toBe(30);
    expect(score(ROW.different, [1, 2, 3, 4, 4])).toBe(0);
    expect(score(ROW.five, [2, 2, 2, 2, 2])).toBe(50);
    expect(score(ROW.five, [2, 2, 2, 2, 3])).toBe(0);
  });

  it("never adds a bonus", () => {
    const entries = [3, 6, 9, 12, 15, 18, 0, 0, 0, 0, 0];
    expect(bonusEarned(SHAPES_SHEET, entries)).toBe(0);
    expect(sheetScore(SHAPES_SHEET, entries)).toBe(63);
  });
});

describe("89 dice sheet 2: metadata and sharing", () => {
  it("names the game and reuses the shared engine", () => {
    expect(metadata).toEqual({
      id: 89,
      slug: "dice-sheet-2",
      name: "Dice Sheet 2",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("89-dice-sheet-2");
    expect(core.bot).toBeDefined();
  });
});
