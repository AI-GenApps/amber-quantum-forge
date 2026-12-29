import { gameStatus, legalMoves, parseFen } from "@web-games/chess-core";
import { expect, it } from "vitest";
import { castleHint, castleViaRook } from "./castling";

function view(fen: string) {
  const result = parseFen(fen);
  if (!result.ok) throw Error(result.error.message);
  const { position } = result;
  return { position, legal: legalMoves(position), status: gameStatus(position, 1) };
}

it.each([
  ["w", 0],
  ["b", 56],
] as const)("resolves only king-first gestures for %s", (turn, base) => {
  const board = view(`r3k2r/8/8/8/8/8/8/R3K2R ${turn} KQkq - 0 1`);
  for (const [rook, landing] of [
    [0, 2],
    [7, 6],
  ] as const) {
    expect(castleViaRook(board, base + 4, base + rook)).toEqual({
      from: base + 4,
      to: base + landing,
      promotion: 0,
    });
    expect(castleViaRook(board, base + rook, base + 4)).toBeUndefined();
    expect(castleViaRook(board, base + rook, base + landing)).toBeUndefined();
  }
});

it.each([
  ["k7/8/8/8/8/8/8/4K2R w - - 0 1", "King or rook moved"],
  ["k7/8/8/8/8/8/8/4KB1R w K - 0 1", "Castle path blocked"],
  ["k3r3/8/8/8/8/8/8/4K2R w K - 0 1", "Can't castle in check"],
  ["k4r2/8/8/8/8/8/8/4K2R w K - 0 1", "King path under attack"],
  ["k5r1/8/8/8/8/8/8/4K2R w K - 0 1", "King path under attack"],
])("explains illegal castling without granting a move in %s", (fen, reason) => {
  const board = view(fen);
  expect(castleViaRook(board, 4, 7)).toBeUndefined();
  expect(castleHint(board, 4, 7)).toBe(reason);
  expect(castleHint(board, 4, 6)).toBe(reason);
  expect(castleHint(board, 7, 6)).toBeNull();
});
