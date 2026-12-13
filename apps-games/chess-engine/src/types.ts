// Shared constants and move encoding. Squares use the 0x88 layout: square = rank * 16 + file.
// A move is one 32-bit integer: from (7 bits) | to (7 bits) << 7 | promotion type << 14 | flags << 17.
// A castling move is encoded as "king square -> own rook square" for every layout (Chess960 style).

export const WHITE = 0;
export const BLACK = 1;
export type Side = 0 | 1;

export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const makePiece = (side: number, type: number): number => type | (side << 3);

export const F_CAPTURE = 1 << 17;
export const F_EP = 1 << 18;
export const F_DOUBLE = 1 << 19;
export const F_CASTLE = 1 << 20;

export const NO_MOVE = 0;

export const moveFrom = (move: number): number => move & 127;
export const moveTo = (move: number): number => (move >> 7) & 127;
export const movePromo = (move: number): number => (move >> 14) & 7;
export const makeMove = (from: number, to: number, promo = 0, flags = 0): number =>
  from | (to << 7) | (promo << 14) | flags;

export const MAX_PLY = 128;
export const MAX_MOVES = 256;
export const INFINITY = 32000;
export const MATE = 30000;
export const MATE_BOUND = MATE - MAX_PLY;

export const KNIGHT_OFFSETS = [31, 33, 14, 18, -31, -33, -14, -18] as const;
export const KING_OFFSETS = [1, -1, 16, -16, 15, 17, -15, -17] as const;
export const BISHOP_DIRS = [15, 17, -15, -17] as const;
export const ROOK_DIRS = [1, -1, 16, -16] as const;

export const squareName = (square: number): string =>
  String.fromCharCode(97 + (square & 7)) + String((square >> 4) + 1);

export const parseSquareName = (text: string): number => {
  const file = text.charCodeAt(0) - 97;
  const rank = text.charCodeAt(1) - 49;
  if (text.length < 2 || file < 0 || file > 7 || rank < 0 || rank > 7) return -1;
  return rank * 16 + file;
};

const PROMO_LETTERS = " pnbrqk";

export const promoLetter = (type: number): string => PROMO_LETTERS.charAt(type);
export const promoType = (letter: string): number => PROMO_LETTERS.indexOf(letter.toLowerCase());
