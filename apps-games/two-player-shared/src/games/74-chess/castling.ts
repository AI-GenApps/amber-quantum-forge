import { castleIndex, castleSquares, KING, MoveFlag, makePiece, ROOK } from "@web-games/chess-core";
import type { ChessView } from "@web-games/two-player-core/games/74-chess";
import { text } from "./messages";

export function castleViaRook(
  { legal, position }: Pick<ChessView, "legal" | "position">,
  from: number,
  square: number,
) {
  const move = legal.find(
    (move) =>
      move.from === from &&
      (move.flags & MoveFlag.Castle) !== 0 &&
      castleSquares(position, move, position.turn).rookFrom === square,
  );
  return move && { from: move.from, to: move.to, promotion: move.promotion };
}

export function castleHint(
  { position, status }: Pick<ChessView, "position" | "status">,
  from: number,
  to: number,
) {
  const { board, turn, castling } = position;
  const base = turn * 56;
  if (from !== base + 4 || board[from] !== makePiece(turn, KING)) return null;
  const right = to > from;
  const rook = base + (right ? 7 : 0);
  if (to !== base + (right ? 6 : 2) && !(to === rook && board[to] === makePiece(turn, ROOK)))
    return null;
  if (!(castling & (1 << castleIndex(turn, right)))) return text.castleMoved;
  if (status.kind === "check") return text.castleCheck;
  if (board.slice(Math.min(rook, from) + 1, Math.max(rook, from)).some(Boolean))
    return text.castleBlocked;
  return text.castleAttacked;
}
