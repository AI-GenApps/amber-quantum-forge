import { BLACK, makePiece, PIECE_LETTERS, type Piece, WHITE } from "../types";

const LETTER_TYPES: Readonly<Record<string, number>> = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };

export const pieceLetter = (piece: Piece): string => {
  if (piece === 0) return "";
  const letter = PIECE_LETTERS.charAt(piece & 7);
  return piece >> 3 === WHITE ? letter : letter.toLowerCase();
};

export const letterPiece = (letter: string): Piece | null => {
  const type = LETTER_TYPES[letter.toLowerCase()];
  if (type === undefined || letter.length !== 1) return null;
  return makePiece(letter === letter.toLowerCase() ? BLACK : WHITE, type);
};

export const parsePlacement = (text: string): Piece[] | null => {
  const field = text.trim().split(/\s+/)[0] ?? "";
  const ranks = field.split("/");
  if (ranks.length !== 8) return null;
  const squares: Piece[] = new Array<Piece>(64).fill(0);
  for (let row = 0; row < 8; row++) {
    const rank = 7 - row;
    let file = 0;
    for (const char of ranks[row] ?? "") {
      if (char >= "1" && char <= "8") {
        file += Number(char);
        if (file > 8) return null;
        continue;
      }
      const piece = letterPiece(char);
      if (piece === null || file > 7) return null;
      squares[rank * 8 + file] = piece;
      file++;
    }
    if (file !== 8) return null;
  }
  return squares;
};

export const squaresPlacement = (squares: ArrayLike<number>): string => {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = squares[rank * 8 + file] ?? 0;
      if (piece === 0) {
        empty++;
        continue;
      }
      if (empty > 0) row += String(empty);
      empty = 0;
      row += pieceLetter(piece);
    }
    rows.push(empty > 0 ? row + String(empty) : row);
  }
  return rows.join("/");
};

export const countPieces = (squares: ArrayLike<number>): number => {
  let count = 0;
  for (let square = 0; square < 64; square++) if ((squares[square] ?? 0) !== 0) count++;
  return count;
};

export const isPlacement = (text: string): boolean => parsePlacement(text) !== null;
