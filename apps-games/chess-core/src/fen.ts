import { isSquareAttacked } from "./attacks";
import { castleIndex } from "./castling";
import {
  BLACK,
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

interface CastleToken {
  readonly color: 0 | 1;
  readonly kingSide: boolean | null;
  readonly file: number;
}

const CLASSICAL_TOKENS: Readonly<Record<string, CastleToken>> = {
  K: { color: WHITE, kingSide: true, file: -1 },
  Q: { color: WHITE, kingSide: false, file: -1 },
  k: { color: BLACK, kingSide: true, file: -1 },
  q: { color: BLACK, kingSide: false, file: -1 },
};

const tokenFor = (char: string): CastleToken | null => {
  const classical = CLASSICAL_TOKENS[char];
  if (classical) return classical;
  if (char >= "A" && char <= "H") {
    return { color: WHITE, kingSide: null, file: char.charCodeAt(0) - 65 };
  }
  if (char >= "a" && char <= "h") {
    return { color: BLACK, kingSide: null, file: char.charCodeAt(0) - 97 };
  }
  return null;
};

const parseCastling = (text: string): CastleToken[] | null => {
  if (text === "-") return [];
  const tokens: CastleToken[] = [];
  const seen = new Set<string>();
  for (const char of text) {
    const token = tokenFor(char);
    if (token === null || seen.has(char)) return null;
    seen.add(char);
    tokens.push(token);
  }
  return tokens.length === 0 ? null : tokens;
};

interface ResolvedCastling {
  readonly castling: number;
  readonly rooks: Int8Array;
  readonly chess960: boolean;
}

const findRook = (
  board: Uint8Array,
  color: 0 | 1,
  token: CastleToken,
  kingFile: number,
): number => {
  const base = color === WHITE ? 0 : 56;
  const rook = makePiece(color, ROOK);
  if (token.kingSide === null) {
    return board[base + token.file] === rook && token.file !== kingFile ? base + token.file : -1;
  }
  if (token.kingSide) {
    for (let file = 7; file > kingFile; file--) if (board[base + file] === rook) return base + file;
  } else {
    for (let file = 0; file < kingFile; file++) if (board[base + file] === rook) return base + file;
  }
  return -1;
};

const resolveCastling = (
  board: Uint8Array,
  kings: Int8Array,
  tokens: readonly CastleToken[],
): ResolvedCastling | null => {
  const rooks = new Int8Array(4).fill(-1);
  let castling = 0;
  let chess960 = false;
  for (const token of tokens) {
    const king = kings[token.color] ?? -1;
    if (king >> 3 !== (token.color === WHITE ? 0 : 7)) return null;
    const rook = findRook(board, token.color, token, king & 7);
    if (rook < 0) return null;
    const kingSide = rook > king;
    if (token.kingSide !== null && token.kingSide !== kingSide) return null;
    const index = castleIndex(token.color, kingSide);
    if (castling & (1 << index)) return null;
    castling |= 1 << index;
    rooks[index] = rook;
    if ((king & 7) !== 4 || (rook & 7) !== (kingSide ? 7 : 0)) chess960 = true;
  }
  return { castling, rooks, chess960 };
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
  const castleTokens = parseCastling(rights);
  if (castleTokens === null) return fail("bad-castling", "castling field is invalid");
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
  const resolved = resolveCastling(board, kings, castleTokens);
  if (resolved === null) {
    return fail("castling-mismatch", "castling rights do not match king and rook placement");
  }
  const idle = turn === WHITE ? BLACK : WHITE;
  if (isSquareAttacked(board, kings[idle] ?? 0, turn)) {
    return fail("opponent-in-check", "the side not to move is in check");
  }
  const { castling, rooks, chess960 } = resolved;
  const position: Position = {
    board,
    turn,
    castling,
    ep,
    halfmove,
    fullmove,
    hash: 0,
    kings,
    rooks,
    chess960,
  };
  position.hash = computeHash(position);
  return { ok: true, position };
};

const castlingField = (position: Position): string => {
  const letters = position.chess960 ? "" : "KQkq";
  let field = "";
  for (let index = 0; index < 4; index++) {
    if (!(position.castling & (1 << index))) continue;
    if (!position.chess960) {
      field += letters.charAt(index);
      continue;
    }
    const letter = String.fromCharCode(97 + ((position.rooks[index] ?? 0) & 7));
    field += index < 2 ? letter.toUpperCase() : letter;
  }
  return field;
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
  const rights = castlingField(position);
  const ep = position.ep >= 0 ? squareName(position.ep) : "-";
  const side = position.turn === WHITE ? "w" : "b";
  return `${rows.join("/")} ${side} ${rights || "-"} ${ep} ${position.halfmove} ${position.fullmove}`;
};

export const createPosition = (): Position => {
  const result = parseFen(START_FEN);
  if (!result.ok) throw new Error("start position is invalid");
  return result.position;
};
