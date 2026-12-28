import { SHAPES_SHEET } from "@web-games/two-player-core/games/89-dice-sheet-2";
import { many, type SheetSpec, UPPER_STYLES } from "../10-dice-sheet";

/**
 * Game 89: the shorter eleven-row sheet on a cocoa table. Ones to Sixes on the left, the five
 * combinations on the right, each marked with its own small shapes (squares, circles, diamonds,
 * triangles and stars).
 */
export const SHAPES_SPEC: SheetSpec = {
  config: SHAPES_SHEET,
  theme: "cocoa",
  blocks: [
    [0, 1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10],
  ],
  rows: [
    ...UPPER_STYLES,
    { short: "3 kind", glyphs: many("square", 3) },
    { short: "4 kind", glyphs: many("circle", 4) },
    { short: "Full house", glyphs: [...many("square", 3), ...many("circle", 2)] },
    {
      short: "Distinct",
      glyphs: [
        { kind: "square" },
        { kind: "circle" },
        { kind: "diamond" },
        { kind: "triangle" },
        { kind: "star" },
      ],
    },
    { short: "5 kind", glyphs: many("star", 5) },
  ],
};
