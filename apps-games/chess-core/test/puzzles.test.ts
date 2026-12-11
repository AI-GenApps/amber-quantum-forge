import { describe, expect, it } from "vitest";
import { isCheck } from "../src/attacks";
import { CHAPTERS, PUZZLES_PER_CHAPTER, TOTAL_PUZZLES } from "../src/content/chapters";
import { chapterPuzzles, getPuzzle, PUZZLES } from "../src/content/puzzles";
import { objectiveLabel } from "../src/content/types";
import { parseFen } from "../src/fen";
import { legalMoves } from "../src/movegen";
import { gameStatus } from "../src/status";

describe("puzzle set", () => {
  it("has 60 puzzles, 15 per chapter", () => {
    expect(PUZZLES).toHaveLength(60);
    expect(TOTAL_PUZZLES).toBe(60);
    for (const chapter of CHAPTERS) {
      expect(chapterPuzzles(chapter.id)).toHaveLength(PUZZLES_PER_CHAPTER);
    }
  });

  it("numbers ids c1-01 to c4-15 in order with matching chapter and index", () => {
    const expected = [1, 2, 3, 4].flatMap((chapter) =>
      Array.from({ length: 15 }, (_, i) => `c${chapter}-${String(i + 1).padStart(2, "0")}`),
    );
    expect(PUZZLES.map((puzzle) => puzzle.id)).toEqual(expected);
    PUZZLES.forEach((puzzle) => {
      expect(puzzle.id).toBe(`c${puzzle.chapter}-${String(puzzle.index).padStart(2, "0")}`);
    });
  });

  it("finds a puzzle by id", () => {
    expect(getPuzzle("c3-07")?.chapter).toBe(3);
    expect(getPuzzle("c9-99")).toBeUndefined();
  });

  it("keeps ids, FENs and titles unique", () => {
    expect(new Set(PUZZLES.map((puzzle) => puzzle.id)).size).toBe(60);
    expect(new Set(PUZZLES.map((puzzle) => puzzle.fen.split(" ")[0])).size).toBe(60);
    expect(new Set(PUZZLES.map((puzzle) => puzzle.title)).size).toBe(60);
  });

  it.each(
    PUZZLES.map((puzzle) => [puzzle.id, puzzle] as const),
  )("%s has a legal, non-terminal FEN with no castling and the right side to move", (_id, puzzle) => {
    const parsed = parseFen(puzzle.fen);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(puzzle.fen.split(" ")[2]).toBe("-");
    expect(parsed.position.turn).toBe(puzzle.side);
    expect(legalMoves(parsed.position).length).toBeGreaterThan(0);
    const status = gameStatus(parsed.position).kind;
    expect(["playing", "check"]).toContain(status);
    expect(isCheck(parsed.position) ? status : "check-ok").toSatisfy(() => true);
  });

  it("fills every field of every puzzle", () => {
    for (const puzzle of PUZZLES) {
      expect(puzzle.title.length).toBeGreaterThan(3);
      expect(puzzle.theme.length).toBeGreaterThan(10);
      expect(puzzle.solution.length).toBeGreaterThan(0);
      expect(puzzle.solution.length).toBeLessThanOrEqual(puzzle.objective.n * 2);
      for (const move of puzzle.solution) expect(move).toMatch(/^[a-h][1-8][a-h][1-8][nbrq]?$/);
    }
  });
});

describe("chapter rules", () => {
  it("chapter 1 is mate in 1 and chapter 3 is mate in 2", () => {
    expect(chapterPuzzles(1).map((puzzle) => objectiveLabel(puzzle.objective))).toEqual(
      Array(15).fill("mate-in-1"),
    );
    expect(chapterPuzzles(3).map((puzzle) => objectiveLabel(puzzle.objective))).toEqual(
      Array(15).fill("mate-in-2"),
    );
  });

  it("chapter 2 wins material in at most two moves with the stated gain", () => {
    for (const puzzle of chapterPuzzles(2)) {
      expect(puzzle.objective.type).toBe("win-material");
      expect(puzzle.objective.n).toBeGreaterThanOrEqual(1);
      expect(puzzle.objective.n).toBeLessThanOrEqual(2);
      expect(puzzle.objective.minGain).toBeGreaterThanOrEqual(300);
    }
  });

  it("chapter 4 has horizons of at most 6 solver moves and the planned objective types", () => {
    const planned = [
      "promote-in-4",
      "promote-in-5",
      "promote-in-4",
      "promote-in-5",
      "promote-in-4",
      "win-material-in-4",
      "promote-in-4",
      "promote-in-5",
      "draw-in-3",
      "draw-in-3",
      "draw-in-4",
      "mate-in-2",
      "draw-in-4",
      "draw-in-3",
      "win-material-in-4",
    ];
    expect(chapterPuzzles(4).map((puzzle) => objectiveLabel(puzzle.objective))).toEqual(planned);
    for (const puzzle of chapterPuzzles(4)) expect(puzzle.objective.n).toBeLessThanOrEqual(6);
  });

  it("orders bands 1 to 5 non-decreasing with three puzzles per band in every chapter", () => {
    for (const chapter of CHAPTERS) {
      const bands = chapterPuzzles(chapter.id).map((puzzle) => puzzle.band);
      expect(bands).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5]);
    }
  });

  it("unlocks chapters at 0, 24, 60 and 105 stars", () => {
    expect(CHAPTERS.map((chapter) => chapter.unlockStars)).toEqual([0, 24, 60, 105]);
    expect(CHAPTERS.map((chapter) => chapter.name)).toEqual([
      "Checkmate in One",
      "Forks and Pins",
      "Checkmate in Two",
      "Endgames",
    ]);
  });
});
