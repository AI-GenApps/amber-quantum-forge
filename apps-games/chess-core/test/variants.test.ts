import { describe, expect, it } from "vitest";
import { PUZZLES } from "../src/content/puzzles";
import { variantPuzzle } from "../src/content/symmetry";
import { SYMMETRIES } from "../src/content/types";
import { verifyPuzzle } from "../src/content/verify";

const slow = process.env.CHESS_FAST === "1" ? it.skip : it;

describe("all 240 board variants", () => {
  slow("re-proves every puzzle under all four symmetries", () => {
    let proven = 0;
    for (const puzzle of PUZZLES) {
      for (const symmetry of SYMMETRIES) {
        const variant = variantPuzzle(puzzle, symmetry);
        const result = verifyPuzzle(variant);
        expect({ id: puzzle.id, symmetry, problems: result.problems }).toEqual({
          id: puzzle.id,
          symmetry,
          problems: [],
        });
        proven++;
      }
    }
    expect(proven).toBe(240);
  });

  it("re-proves the mirror and colour swap of every puzzle even in fast mode", () => {
    for (const puzzle of PUZZLES) {
      for (const symmetry of ["mirror", "swap"] as const) {
        const result = verifyPuzzle(variantPuzzle(puzzle, symmetry));
        expect({ id: puzzle.id, symmetry, problems: result.problems }).toEqual({
          id: puzzle.id,
          symmetry,
          problems: [],
        });
      }
    }
  });
});
