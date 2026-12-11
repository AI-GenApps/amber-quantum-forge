import { isCheck } from "./attacks";
import { legalMoves } from "./movegen";
import { BISHOP, type GameStatus, KNIGHT, opposite, type Position, WHITE } from "./types";

export const insufficientMaterial = (position: Position): boolean => {
  let minors = 0;
  let knights = 0;
  const bishopColors = new Set<number>();
  for (let square = 0; square < 64; square++) {
    const piece = (position.board[square] ?? 0) & 7;
    if (piece === 0 || piece === 6) continue;
    if (piece === KNIGHT) {
      knights++;
      minors++;
    } else if (piece === BISHOP) {
      bishopColors.add(((square >> 3) + (square & 7)) & 1);
      minors++;
    } else {
      return false;
    }
  }
  if (minors === 0) return true;
  if (minors === 1) return true;
  return knights === 0 && bishopColors.size === 1;
};

export const gameStatus = (position: Position, repetitions = 1): GameStatus => {
  const check = isCheck(position);
  if (legalMoves(position).length === 0) {
    return check ? { kind: "checkmate", winner: opposite(position.turn) } : { kind: "stalemate" };
  }
  if (insufficientMaterial(position)) return { kind: "draw", reason: "insufficient-material" };
  if (position.halfmove >= 100) return { kind: "draw", reason: "fifty-move" };
  if (repetitions >= 3) return { kind: "draw", reason: "threefold" };
  return check ? { kind: "check" } : { kind: "playing" };
};

export const isGameOver = (status: GameStatus): boolean =>
  status.kind === "checkmate" || status.kind === "stalemate" || status.kind === "draw";

export const resultToken = (status: GameStatus): "1-0" | "0-1" | "1/2-1/2" | "*" => {
  if (status.kind === "checkmate") return status.winner === WHITE ? "1-0" : "0-1";
  if (status.kind === "stalemate" || status.kind === "draw") return "1/2-1/2";
  return "*";
};
