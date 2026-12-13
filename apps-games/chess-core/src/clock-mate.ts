import type { GameResultToken } from "./game";
import {
  BISHOP,
  type Color,
  KING,
  KNIGHT,
  opposite,
  type Position,
  pieceColor,
  pieceType,
  WHITE,
} from "./types";

export const canDeliverMate = (position: Position, color: Color): boolean => {
  let minors = 0;
  let knights = 0;
  let opponentMaterial = false;
  const bishopColors = new Set<number>();
  for (let square = 0; square < 64; square++) {
    const piece = position.board[square] ?? 0;
    const type = pieceType(piece);
    if (piece === 0 || type === KING) continue;
    if (pieceColor(piece) !== color) {
      opponentMaterial = true;
    } else if (type === KNIGHT) {
      knights++;
      minors++;
    } else if (type === BISHOP) {
      bishopColors.add(((square >> 3) + (square & 7)) & 1);
      minors++;
    } else {
      return true;
    }
  }
  if (minors === 0) return false;
  if (opponentMaterial) return true;
  if (minors === 1) return false;
  return !(knights === 0 && bishopColors.size === 1);
};

export const flagResult = (position: Position, flagged: Color): GameResultToken => {
  const winner = opposite(flagged);
  if (!canDeliverMate(position, winner)) return "1/2-1/2";
  return winner === WHITE ? "1-0" : "0-1";
};
