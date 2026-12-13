import { describe, expect, it } from "vitest";
import { accuracyOf, compareBoards, compareSquares } from "../../src/training/compare";
import {
  countPieces,
  isPlacement,
  letterPiece,
  parsePlacement,
  pieceLetter,
  squaresPlacement,
} from "../../src/training/placement";

const TARGET = "4k3/8/8/3q4/8/8/4P3/R3K3 w - - 0 1";

const statusOf = (fen: string, placement: string, square: string) => {
  const result = compareBoards(fen, placement);
  const index = square.charCodeAt(0) - 97 + (Number(square[1]) - 1) * 8;
  return result?.squares.find((entry) => entry.square === index)?.status;
};

describe("placement helpers", () => {
  it("round-trips a placement through squares", () => {
    const placement = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR";
    expect(squaresPlacement(parsePlacement(placement) ?? [])).toBe(placement);
  });

  it("accepts a full FEN and reads only its placement field", () => {
    expect(parsePlacement(TARGET)).toEqual(parsePlacement("4k3/8/8/3q4/8/8/4P3/R3K3"));
  });

  it.each([
    "",
    "8/8/8/8/8/8/8",
    "8/8/8/8/8/8/8/9",
    "8/8/8/8/8/8/8/7",
    "8/8/8/8/8/8/8/ppppppppp",
    "8/8/8/8/8/8/8/x7",
    "8/8/8/8/8/8/8/8/8",
  ])("rejects malformed placement %j", (text) => {
    expect(parsePlacement(text)).toBeNull();
    expect(isPlacement(text)).toBe(false);
  });

  it("maps letters and pieces both ways", () => {
    expect(pieceLetter(letterPiece("Q") ?? 0)).toBe("Q");
    expect(pieceLetter(letterPiece("n") ?? 0)).toBe("n");
    expect(letterPiece("z")).toBeNull();
    expect(letterPiece("QQ")).toBeNull();
    expect(pieceLetter(0)).toBe("");
    expect(countPieces(parsePlacement(TARGET) ?? [])).toBe(5);
  });
});

describe("compareBoards", () => {
  it("scores a perfect rebuild at 100", () => {
    const result = compareBoards(TARGET, "4k3/8/8/3q4/8/8/4P3/R3K3");
    expect(result?.accuracy).toBe(100);
    expect(result?.correct).toBe(5);
    expect(result?.targetPieces).toBe(5);
    expect(result?.squares.every((entry) => entry.status === "correct")).toBe(true);
  });

  it("scores an empty board at 0 and marks every piece missing", () => {
    const result = compareBoards(TARGET, "8/8/8/8/8/8/8/8");
    expect(result?.accuracy).toBe(0);
    expect(result?.missing).toBe(5);
    expect(result?.squares).toHaveLength(5);
  });

  it("labels each square correct, wrong-piece, missing or extra", () => {
    const submitted = "4k3/8/8/3Q4/8/7p/4P3/4K3";
    expect(statusOf(TARGET, submitted, "e8")).toBe("correct");
    expect(statusOf(TARGET, submitted, "d5")).toBe("wrong-piece");
    expect(statusOf(TARGET, submitted, "a1")).toBe("missing");
    expect(statusOf(TARGET, submitted, "h3")).toBe("extra");
    expect(statusOf(TARGET, submitted, "e2")).toBe("correct");
    expect(statusOf(TARGET, submitted, "b2")).toBeUndefined();
  });

  it("treats the right piece colour as part of correctness", () => {
    expect(statusOf(TARGET, "4k3/8/8/3Q4/8/8/4P3/R3K3", "d5")).toBe("wrong-piece");
  });

  it("computes round(correct / (target + extra) * 100)", () => {
    const result = compareBoards(TARGET, "4k3/8/8/3Q4/8/7p/4P3/4K3");
    expect(result).toMatchObject({ correct: 3, wrongPiece: 1, missing: 1, extra: 1 });
    expect(result?.accuracy).toBe(Math.round((3 / 6) * 100));
    expect(compareBoards(TARGET, "4k3/8/8/3q4/8/8/4P3/R3K3")?.accuracy).toBe(100);
    expect(compareBoards(TARGET, "4k3/8/8/3q4/8/pp6/4P3/R3K3")?.accuracy).toBe(
      Math.round((5 / 7) * 100),
    );
  });

  it("penalises extra pieces on otherwise perfect boards", () => {
    const result = compareBoards(TARGET, "4k3/8/8/3q4/8/8/4P3/R3K2n");
    expect(result?.correct).toBe(5);
    expect(result?.extra).toBe(1);
    expect(result?.accuracy).toBe(83);
  });

  it("does not count a wrong piece twice", () => {
    const result = compareBoards(TARGET, "4k3/8/8/3r4/8/8/4P3/R3K3");
    expect(result?.accuracy).toBe(80);
    expect(result?.wrongPiece).toBe(1);
    expect(result?.extra).toBe(0);
  });

  it("returns null for a malformed submission and throws for a bad target", () => {
    expect(compareBoards(TARGET, "nonsense")).toBeNull();
    expect(() => compareBoards("nonsense", "8/8/8/8/8/8/8/8")).toThrow(RangeError);
  });

  it("works on raw squares for the UI", () => {
    const target = parsePlacement(TARGET) ?? [];
    expect(compareSquares(target, target).accuracy).toBe(100);
    expect(compareSquares(target, new Array(64).fill(0)).accuracy).toBe(0);
  });

  it("guards the empty denominator", () => {
    expect(accuracyOf(0, 0, 0)).toBe(0);
  });
});
