import {
  fixedRow,
  isAllDifferent,
  isFiveOfAKind,
  isFullHouse,
  kindRow,
  type SheetConfig,
  upperRows,
} from "../10-dice-sheet";

/**
 * Game 89: eleven rows, no upper bonus, no chance row and no runs. The row icons are shapes in
 * the view (squares for three, circles for four, mixed shapes for all different, stars for five).
 */
export const SHAPES_SHEET: SheetConfig = {
  id: "shapes",
  rows: [
    ...upperRows(),
    kindRow("three-kind", "Three of a kind", 3, 22),
    kindRow("four-kind", "Four of a kind", 4, 20),
    fixedRow("full-house", "Full house", 25, 15, isFullHouse),
    fixedRow("all-different", "All different", 30, 18, isAllDifferent),
    fixedRow("five-kind", "Five of a kind", 50, 25, isFiveOfAKind),
  ],
  bonus: null,
};
