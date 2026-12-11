import { isSquareAttacked } from "./attacks";
import {
  BLACK,
  CastlingRight,
  KING,
  makePiece,
  PAWN,
  PIECE_LETTERS,
  type Position,
  parseSquare,
  ROOK,
  squareName,
  WHITE,
} from "./types";
import { computeHash } from "./zobrist";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export type FenErrorCode =
  | "field-count"
  | "bad-placement"
  | "bad-turn"
  | "bad-castling"
  | "bad-en-passant"
  | "bad-halfmove"
  | "bad-fullmove"
  | "king-count"
  | "pawn-rank"
  | "opponent-in-check"
  | "castling-mismatch";

export interface FenError {
  readonly code: FenErrorCode;
  readonly message: string;
}

export type FenResult =
  | { readonly ok: true; readonly position: Position }
  | { readonly ok: false; readonly error: FenError };

const fail = (code: FenErrorCode, message: string): FenResult => ({
  ok: false,
  error: { code, message },
});

const LETTER_TYPES: Readonly<Record<string, number>> = {
  p: 1,
  n: 2,
  b: 3,
  r: 4,
  q: 5,
  k: 6,
};

const parsePlacement = (text: string, board: Uint8Array): FenError | null => {
  const ranks = text.split("/");
  if (ranks.length !== 8) return { code: "bad-placement", message: "placement needs 8 ranks" };
  for (let row = 0; row < 8; row++) {
    const rank = 7 - row;
    let file = 0;
    for (const char of ranks[row] ?? "") {
      if (char >= "1" && char <= "8") {
        file += Number(char);
        continue;
      }
      const type = LETTER_TYPES[char.toLowerCase()];
      if (type === undefined || file > 7) {
        return { code: "bad-placement", message: `bad piece or overflow in rank ${rank + 1}` };
      }
      board[rank * 8 + file] = makePiece(char === char.toLowerCase() ? BLACK : WHITE, type);
      file++;
    }
    if (file !== 8) return { code: "bad-placement", message: `rank ${rank + 1} does not sum to 8` };
  }
  return null;
};

const CASTLING_BITS: Readonly<Record<string, number>> = {
  K: CastlingRight.WhiteKing,
  Q: CastlingRight.WhiteQueen,
  k: CastlingRight.BlackKing,
  q: CastlingRight.BlackQueen,
};

const parseCastling = (text: string): number | null => {
  if (text === "-") return 0;
  let rights = 0;
  for (const char of text) {
    const bit = CASTLING_BITS[char];
    if (bit === undefined || rights & bit) return null;
    rights |= bit;
  }
  return rights === 0 ? null : rights;
};

const castlingConsistent = (board: Uint8Array, rights: number): boolean => {
  const checks: readonly [number, number, number, 0 | 1][] = [
    [CastlingRight.WhiteKing, 4, 7, WHITE],
    [CastlingRight.WhiteQueen, 4, 0, WHITE],
    [CastlingRight.BlackKing, 60, 63, BLACK],
    [CastlingRight.BlackQueen, 60, 56, BLACK],
  ];
  for (const [bit, kingSquare, rookSquare, color] of checks) {
    if (!(rights & bit)) continue;
    if (board[kingSquare] !== makePiece(color, KING)) return false;
    if (board[rookSquare] !== makePiece(color, ROOK)) return false;
  }
  return true;
};

const parseEnPassant = (text: string, turn: number, board: Uint8Array): number | null => {
  if (text === "-") return -1;
  const square = parseSquare(text);
  if (square === null) return null;
  const rank = square >> 3;
  if (turn === WHITE) {
    if (rank !== 5 || board[square] !== 0) return null;
    if (board[square - 8] !== makePiece(BLACK, PAWN) || board[square + 8] !== 0) return null;
  } else {
    if (rank !== 2 || board[square] !== 0) return null;
    if (board[square + 8] !== makePiece(WHITE, PAWN) || board[square - 8] !== 0) return null;
  }
  return square;
};

const parseCounter = (text: string, minimum: number): number | null => {
  if (!/^\d{1,5}$/.test(text)) return null;
  const value = Number(text);
  return value >= minimum ? value : null;
};

export const parseFen = (fen: string): FenResult => {
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6) return fail("field-count", "FEN needs 6 fields");
  const [placement = "", side = "", rights = "", enPassant = "", half = "", full = ""] = fields;
  const board = new Uint8Array(64);
  const placementError = parsePlacement(placement, board);
  if (placementError) return { ok: false, error: placementError };
  if (side !== "w" && side !== "b") return fail("bad-turn", "side to move must be w or b");
  const turn = side === "w" ? WHITE : BLACK;
  const castling = parseCastling(rights);
  if (castling === null) return fail("bad-castling", "castling field is invalid");
  const ep = parseEnPassant(enPassant, turn, board);
  if (ep === null) return fail("bad-en-passant", "en passant square is invalid");
  const halfmove = parseCounter(half, 0);
  if (halfmove === null) return fail("bad-halfmove", "halfmove clock is invalid");
  const fullmove = parseCounter(full, 1);
  if (fullmove === null) return fail("bad-fullmove", "fullmove number is invalid");

  const kings = new Int8Array(2).fill(-1);
  const kingCounts = [0, 0];
  for (let square = 0; square < 64; square++) {
    const piece = board[square] ?? 0;
    if ((piece & 7) === KING) {
      const color = piece >> 3;
      kingCounts[color] = (kingCounts[color] ?? 0) + 1;
      kings[color] = square;
    }
    if ((piece & 7) === PAWN && (square < 8 || square >= 56)) {
      return fail("pawn-rank", "pawns cannot stand on rank 1 or 8");
    }
  }
  if (kingCounts[0] !== 1 || kingCounts[1] !== 1) return fail("king-count", "need one king each");
  if (!castlingConsistent(board, castling)) {
    return fail("castling-mismatch", "castling rights do not match king and rook placement");
  }
  const idle = turn === WHITE ? BLACK : WHITE;
  if (isSquareAttacked(board, kings[idle] ?? 0, turn)) {
    return fail("opponent-in-check", "the side not to move is in check");
  }
  const position: Position = { board, turn, castling, ep, halfmove, fullmove, hash: 0, kings };
  position.hash = computeHash(position);
  return { ok: true, position };
};

export const toFen = (position: Position): string => {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = position.board[rank * 8 + file] ?? 0;
      if (piece === 0) {
        empty++;
        continue;
      }
      if (empty > 0) row += String(empty);
      empty = 0;
      const letter = PIECE_LETTERS.charAt(piece & 7);
      row += piece >> 3 === WHITE ? letter : letter.toLowerCase();
    }
    rows.push(empty > 0 ? row + String(empty) : row);
  }
  let rights = "";
  if (position.castling & CastlingRight.WhiteKing) rights += "K";
  if (position.castling & CastlingRight.WhiteQueen) rights += "Q";
  if (position.castling & CastlingRight.BlackKing) rights += "k";
  if (position.castling & CastlingRight.BlackQueen) rights += "q";
  const ep = position.ep >= 0 ? squareName(position.ep) : "-";
  const side = position.turn === WHITE ? "w" : "b";
  return `${rows.join("/")} ${side} ${rights || "-"} ${ep} ${position.halfmove} ${position.fullmove}`;
};

export const createPosition = (): Position => {
  const result = parseFen(START_FEN);
  if (!result.ok) throw new Error("start position is invalid");
  return result.position;
};
