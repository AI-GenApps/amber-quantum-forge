export const WHITE = 0;
export const BLACK = 1;
export type Color = 0 | 1;

export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;

export type Piece = number;
export type Square = number;

export const MoveFlag = {
  Capture: 1,
  DoublePush: 2,
  EnPassant: 4,
  Castle: 8,
} as const;

export const CastlingRight = {
  WhiteKing: 1,
  WhiteQueen: 2,
  BlackKing: 4,
  BlackQueen: 8,
} as const;

export interface Move {
  readonly from: Square;
  readonly to: Square;
  readonly promotion: number;
  readonly flags: number;
}

export interface Position {
  board: Uint8Array;
  turn: Color;
  castling: number;
  ep: number;
  halfmove: number;
  fullmove: number;
  hash: number;
  kings: Int8Array;
  rooks: Int8Array;
  chess960: boolean;
}

export type DrawReason = "threefold" | "fifty-move" | "insufficient-material";

export type GameStatus =
  | { readonly kind: "playing" }
  | { readonly kind: "check" }
  | { readonly kind: "checkmate"; readonly winner: Color }
  | { readonly kind: "stalemate" }
  | { readonly kind: "draw"; readonly reason: DrawReason };

export const makePiece = (color: Color, type: number): Piece => type | (color << 3);
export const pieceType = (piece: Piece): number => piece & 7;
export const pieceColor = (piece: Piece): Color => (piece >> 3) as Color;
export const opposite = (color: Color): Color => (color === WHITE ? BLACK : WHITE);
export const fileOf = (square: Square): number => square & 7;
export const rankOf = (square: Square): number => square >> 3;
export const toSquare = (file: number, rank: number): Square => rank * 8 + file;

export const createMove = (from: Square, to: Square, promotion = 0, flags = 0): Move => ({
  from,
  to,
  promotion,
  flags,
});

export const sameMove = (a: Move, b: Move): boolean =>
  a.from === b.from && a.to === b.to && a.promotion === b.promotion;

export const packMove = (move: Move): number => move.from | (move.to << 6) | (move.promotion << 12);

export const squareName = (square: Square): string =>
  `${String.fromCharCode(97 + fileOf(square))}${rankOf(square) + 1}`;

export const parseSquare = (name: string): Square | null => {
  if (name.length !== 2) return null;
  const file = name.charCodeAt(0) - 97;
  const rank = name.charCodeAt(1) - 49;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return toSquare(file, rank);
};

export const pieceAt = (board: Uint8Array, square: Square): Piece => board[square] ?? 0;

export const PIECE_LETTERS = " PNBRQK";

export const clonePosition = (position: Position): Position => ({
  board: position.board.slice(),
  turn: position.turn,
  castling: position.castling,
  ep: position.ep,
  halfmove: position.halfmove,
  fullmove: position.fullmove,
  hash: position.hash,
  kings: position.kings.slice(),
  rooks: position.rooks.slice(),
  chess960: position.chess960,
});
