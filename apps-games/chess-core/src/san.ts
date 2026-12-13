import { isCheck } from "./attacks";
import { legalMoves } from "./movegen";
import { makeMove, unmakeMove } from "./position";
import {
  fileOf,
  KING,
  type Move,
  MoveFlag,
  PAWN,
  PIECE_LETTERS,
  type Position,
  parseSquare,
  rankOf,
  sameMove,
  squareName,
} from "./types";

export type SanErrorCode = "syntax" | "illegal" | "ambiguous" | "promotion-required";

export interface SanError {
  readonly code: SanErrorCode;
  readonly message: string;
}

export type SanResult =
  | { readonly ok: true; readonly move: Move }
  | { readonly ok: false; readonly error: SanError };

const fileLetter = (square: number): string => String.fromCharCode(97 + fileOf(square));

const checkSuffix = (position: Position, move: Move): string => {
  const undo = makeMove(position, move);
  let suffix = "";
  if (isCheck(position)) suffix = legalMoves(position).length === 0 ? "#" : "+";
  unmakeMove(position, move, undo);
  return suffix;
};

const disambiguation = (position: Position, move: Move, type: number): string => {
  const rivals = legalMoves(position).filter(
    (other) =>
      !(other.flags & MoveFlag.Castle) &&
      other.to === move.to &&
      other.from !== move.from &&
      ((position.board[other.from] ?? 0) & 7) === type,
  );
  if (rivals.length === 0) return "";
  if (!rivals.some((other) => fileOf(other.from) === fileOf(move.from))) {
    return fileLetter(move.from);
  }
  if (!rivals.some((other) => rankOf(other.from) === rankOf(move.from))) {
    return String(rankOf(move.from) + 1);
  }
  return squareName(move.from);
};

export const toSan = (position: Position, move: Move): string => {
  const suffix = checkSuffix(position, move);
  if (move.flags & MoveFlag.Castle) return (move.to > move.from ? "O-O" : "O-O-O") + suffix;
  const type = (position.board[move.from] ?? 0) & 7;
  const capture = move.flags & MoveFlag.Capture ? "x" : "";
  const target = squareName(move.to);
  if (type === PAWN) {
    const lead = capture ? fileLetter(move.from) : "";
    const promotion = move.promotion ? `=${PIECE_LETTERS.charAt(move.promotion)}` : "";
    return `${lead}${capture}${target}${promotion}${suffix}`;
  }
  const letter = PIECE_LETTERS.charAt(type);
  return `${letter}${disambiguation(position, move, type)}${capture}${target}${suffix}`;
};

const SAN_PATTERN = /^([KQRBN])?([a-h])?([1-8])?[x:-]?([a-h][1-8])(?:=?([QRBNqrbn]))?$/;

const PROMOTION_TYPES: Readonly<Record<string, number>> = { Q: 5, R: 4, B: 3, N: 2 };
const PIECE_TYPES: Readonly<Record<string, number>> = { K: KING, Q: 5, R: 4, B: 3, N: 2 };

const err = (code: SanErrorCode, message: string): SanResult => ({
  ok: false,
  error: { code, message },
});

export const parseSan = (position: Position, text: string): SanResult => {
  const cleaned = text
    .trim()
    .replace(/\s*e\.p\./i, "")
    .replace(/[+#!?]+$/, "");
  const legal = legalMoves(position);
  const castle = cleaned.replace(/0/g, "O");
  if (castle === "O-O" || castle === "O-O-O") {
    const short = castle === "O-O";
    const move = legal.find(
      (candidate) => candidate.flags & MoveFlag.Castle && candidate.to > candidate.from === short,
    );
    return move ? { ok: true, move } : err("illegal", `${castle} is not legal here`);
  }
  const match = SAN_PATTERN.exec(cleaned);
  if (!match) return err("syntax", `cannot read "${text}"`);
  const [, letter, fromFile, fromRank, targetName = "", promoLetter] = match;
  const target = parseSquare(targetName);
  if (target === null) return err("syntax", `bad square in "${text}"`);
  const type = letter ? (PIECE_TYPES[letter] ?? 0) : PAWN;
  const promotion = promoLetter ? (PROMOTION_TYPES[promoLetter.toUpperCase()] ?? 0) : 0;
  const candidates = legal.filter((move) => {
    if (move.flags & MoveFlag.Castle) return false;
    if (move.to !== target || ((position.board[move.from] ?? 0) & 7) !== type) return false;
    if (fromFile && fileLetter(move.from) !== fromFile) return false;
    if (fromRank && String(rankOf(move.from) + 1) !== fromRank) return false;
    return true;
  });
  if (candidates.length === 0) return err("illegal", `"${text}" is not a legal move`);
  const promoting = candidates.filter((move) => move.promotion !== 0);
  if (promoting.length > 0 && promotion === 0) {
    return err("promotion-required", `"${text}" needs a promotion piece`);
  }
  const exact = candidates.filter((move) => move.promotion === promotion);
  if (exact.length === 0) return err("illegal", `"${text}" is not a legal move`);
  const first = exact[0];
  if (first === undefined) return err("illegal", `"${text}" is not a legal move`);
  if (exact.length > 1 && !exact.every((move) => sameMove(move, first))) {
    return err("ambiguous", `"${text}" matches more than one move`);
  }
  return { ok: true, move: first };
};
