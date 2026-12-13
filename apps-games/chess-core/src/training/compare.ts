import type { Piece, Square } from "../types";
import { parsePlacement } from "./placement";

export type SquareStatus = "correct" | "wrong-piece" | "missing" | "extra";

export interface SquareResult {
  readonly square: Square;
  readonly status: SquareStatus;
  readonly expected: Piece;
  readonly placed: Piece;
}

export interface Comparison {
  readonly squares: readonly SquareResult[];
  readonly correct: number;
  readonly wrongPiece: number;
  readonly missing: number;
  readonly extra: number;
  readonly targetPieces: number;
  readonly accuracy: number;
}

export const accuracyOf = (correct: number, targetPieces: number, extra: number): number => {
  const total = targetPieces + extra;
  return total <= 0 ? 0 : Math.round((correct / total) * 100);
};

const classify = (expected: Piece, placed: Piece): SquareStatus | null => {
  if (expected === 0) return placed === 0 ? null : "extra";
  if (placed === 0) return "missing";
  return expected === placed ? "correct" : "wrong-piece";
};

export const compareSquares = (
  target: ArrayLike<number>,
  submitted: ArrayLike<number>,
): Comparison => {
  const squares: SquareResult[] = [];
  const tally = { correct: 0, "wrong-piece": 0, missing: 0, extra: 0 };
  let targetPieces = 0;
  for (let square = 0; square < 64; square++) {
    const expected = target[square] ?? 0;
    const placed = submitted[square] ?? 0;
    if (expected !== 0) targetPieces++;
    const status = classify(expected, placed);
    if (status === null) continue;
    tally[status]++;
    squares.push({ square, status, expected, placed });
  }
  return {
    squares,
    correct: tally.correct,
    wrongPiece: tally["wrong-piece"],
    missing: tally.missing,
    extra: tally.extra,
    targetPieces,
    accuracy: accuracyOf(tally.correct, targetPieces, tally.extra),
  };
};

export const compareBoards = (targetFen: string, submittedPlacement: string): Comparison | null => {
  const target = parsePlacement(targetFen);
  if (target === null) throw new RangeError("target is not a valid FEN placement");
  const submitted = parsePlacement(submittedPlacement);
  return submitted === null ? null : compareSquares(target, submitted);
};
