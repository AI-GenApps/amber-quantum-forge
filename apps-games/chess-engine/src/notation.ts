import type { Board } from "./board";
import { generate } from "./movegen";
import { F_CASTLE, MATE, movePromo, promoLetter, promoType, squareName } from "./types";

// UCI long algebraic notation. A castling move is written "king takes own rook" when chess960 is
// true and as the king's two-square (or final) destination otherwise.
export const moveToUci = (move: number, chess960: boolean): string => {
  const from = move & 127;
  let to = (move >> 7) & 127;
  if (move & F_CASTLE && !chess960) to = (from & 0x70) + (to > from ? 6 : 2);
  const promo = movePromo(move);
  return squareName(from) + squareName(to) + (promo ? promoLetter(promo) : "");
};

export const legalMoves = (b: Board): number[] => {
  const list = new Int32Array(256);
  const count = generate(b, list, 0);
  const legal: number[] = [];
  for (let i = 0; i < count; i++) {
    const move = list[i] as number;
    if (!b.make(move)) continue;
    b.unmake();
    legal.push(move);
  }
  return legal;
};

export const parseUciMove = (b: Board, text: string): number => {
  if (text.length < 4 || text.length > 5) return 0;
  const promo = text.length === 5 ? promoType(text.charAt(4)) : 0;
  if (text.length === 5 && promo < 2) return 0;
  const moves = legalMoves(b);
  const plain = moves.find((move) => !(move & F_CASTLE) && moveToUci(move, false) === text);
  if (plain !== undefined) return plain;
  return (
    moves.find(
      (move) =>
        (move & F_CASTLE) !== 0 &&
        (moveToUci(move, true) === text || moveToUci(move, false) === text),
    ) ?? 0
  );
};

export const formatScore = (score: number): string => {
  if (Math.abs(score) >= MATE - 256) {
    const plies = MATE - Math.abs(score);
    const moves = (plies + 1) >> 1;
    return `mate ${score > 0 ? moves : -moves}`;
  }
  return `cp ${score}`;
};
