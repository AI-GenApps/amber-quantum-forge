import type { Board } from "./board";
import { BISHOP, KNIGHT, PAWN, QUEEN, ROOK, WHITE } from "./types";

// For a king on square K and a piece landing on T, DIRECTION[K - T + 119] is the single step from T
// toward K when they share a rank, file or diagonal (0 otherwise); KNIGHT_JUMP marks knight distances.
const DIRECTION = new Int8Array(240);
const KNIGHT_JUMP = new Uint8Array(240);
const DIAGONAL = new Uint8Array(240);

for (let rank = -7; rank <= 7; rank++) {
  for (let file = -7; file <= 7; file++) {
    const diff = rank * 16 + file;
    const index = diff + 119;
    if (diff === 0) continue;
    const abs = [Math.abs(rank), Math.abs(file)];
    if (rank === 0 || file === 0) {
      DIRECTION[index] = rank === 0 ? Math.sign(file) : Math.sign(rank) * 16;
    } else if (abs[0] === abs[1]) {
      DIRECTION[index] = Math.sign(rank) * 16 + Math.sign(file);
      DIAGONAL[index] = 1;
    }
    if ((abs[0] === 1 && abs[1] === 2) || (abs[0] === 2 && abs[1] === 1)) KNIGHT_JUMP[index] = 1;
  }
}

// True when a quiet move of `piece` to `to` attacks the enemy king on `king` directly.
export const givesDirectCheck = (b: Board, piece: number, to: number, king: number): boolean => {
  const type = piece & 7;
  const diff = king - to;
  const index = diff + 119;
  if (type === KNIGHT) return KNIGHT_JUMP[index] === 1;
  if (type === PAWN) {
    return piece >> 3 === WHITE ? diff === 15 || diff === 17 : diff === -15 || diff === -17;
  }
  const step = DIRECTION[index] as number;
  if (step === 0) return false;
  const diagonal = DIAGONAL[index] === 1;
  if (type === BISHOP && !diagonal) return false;
  if (type === ROOK && diagonal) return false;
  if (type !== BISHOP && type !== ROOK && type !== QUEEN) return false;
  for (let s = to + step; s !== king; s += step) if (b.sq[s] !== 0) return false;
  return true;
};
