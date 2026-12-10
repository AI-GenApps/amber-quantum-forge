import {
  BISHOP,
  type Color,
  KNIGHT,
  type Position,
  pieceColor,
  pieceType,
} from "@web-games/chess-core";

/// FIDE 6.9: when a side flags, the game is drawn if the opponent cannot
/// checkmate by any series of legal moves. Same approximation Lichess uses,
/// derived from the material of both sides.

interface Material {
  minors: number;
  knights: number;
  /** Bishop square colours (0 dark / 1 light) seen. */
  bishopColors: Set<number>;
  heavy: boolean;
  others: number;
}

const materialOf = (position: Position, color: Color): Material => {
  const material: Material = {
    minors: 0,
    knights: 0,
    bishopColors: new Set(),
    heavy: false,
    others: 0,
  };
  for (let square = 0; square < 64; square++) {
    const piece = position.board[square] ?? 0;
    const type = pieceType(piece);
    if (type === 0 || type === 6 || pieceColor(piece) !== color) continue;
    if (type === KNIGHT) {
      material.knights++;
      material.minors++;
    } else if (type === BISHOP) {
      material.bishopColors.add(((square >> 3) + (square & 7)) & 1);
      material.minors++;
    } else {
      material.heavy = true;
    }
    material.others++;
  }
  return material;
};

/** True when `winner` can never deliver mate, whatever `loser` plays. */
export const cannotMate = (position: Position, winner: Color): boolean => {
  const loser: Color = winner === 0 ? 1 : 0;
  const mine = materialOf(position, winner);
  if (mine.heavy) return false;
  if (mine.minors === 0) return true;
  const theirs = materialOf(position, loser);
  const sameColourBishopsOnly = (m: Material) => m.knights === 0 && m.bishopColors.size <= 1;
  if (mine.minors === 1 && mine.knights === 1) {
    return theirs.others === 0;
  }
  if (sameColourBishopsOnly(mine)) {
    if (theirs.others === 0) return true;
    if (!sameColourBishopsOnly(theirs) || theirs.heavy || theirs.knights > 0) return false;
    // Only bishops on one colour complex each side: a mate needs opposite complexes.
    const mineColour = Array.from(mine.bishopColors)[0];
    const theirColour = Array.from(theirs.bishopColors)[0];
    return theirs.bishopColors.size === 0 || mineColour === theirColour;
  }
  return false;
};
