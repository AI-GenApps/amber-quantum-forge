import { isSquareAttacked, KING_TARGETS, KNIGHT_TARGETS, PAWN_ATTACKS, RAYS } from "./attacks";
import { castleIndex } from "./castling";
import { makeMove, unmakeMove } from "./position";
import {
  BISHOP,
  BLACK,
  createMove,
  KING,
  KNIGHT,
  type Move,
  MoveFlag,
  makePiece,
  PAWN,
  type Position,
  QUEEN,
  ROOK,
  WHITE,
} from "./types";

const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT] as const;

const pushPawnMove = (out: Move[], from: number, to: number, flags: number, queenOnly: boolean) => {
  const last = to >> 3 === 7 || to >> 3 === 0;
  if (!last) {
    out.push(createMove(from, to, 0, flags));
    return;
  }
  const count = queenOnly ? 1 : PROMOTIONS.length;
  for (let i = 0; i < count; i++) out.push(createMove(from, to, PROMOTIONS[i] ?? QUEEN, flags));
};

const generatePawn = (position: Position, from: number, out: Move[], capturesOnly: boolean) => {
  const { board, turn } = position;
  const forward = turn === WHITE ? 8 : -8;
  const startRank = turn === WHITE ? 1 : 6;
  const one = from + forward;
  if (one >= 0 && one < 64 && board[one] === 0) {
    const promotes = one >> 3 === 7 || one >> 3 === 0;
    if (!capturesOnly || promotes) pushPawnMove(out, from, one, 0, capturesOnly);
    if (!capturesOnly && from >> 3 === startRank && board[one + forward] === 0) {
      out.push(createMove(from, one + forward, 0, MoveFlag.DoublePush));
    }
  }
  for (const target of PAWN_ATTACKS[turn]?.[from] ?? []) {
    const occupant = board[target] ?? 0;
    if (occupant !== 0) {
      if (occupant >> 3 !== turn) pushPawnMove(out, from, target, MoveFlag.Capture, false);
    } else if (target === position.ep) {
      out.push(createMove(from, target, 0, MoveFlag.Capture | MoveFlag.EnPassant));
    }
  }
};

const generateSteps = (
  position: Position,
  from: number,
  targets: readonly number[],
  out: Move[],
  capturesOnly: boolean,
) => {
  const { board, turn } = position;
  for (const to of targets) {
    const occupant = board[to] ?? 0;
    if (occupant === 0) {
      if (!capturesOnly) out.push(createMove(from, to));
    } else if (occupant >> 3 !== turn) {
      out.push(createMove(from, to, 0, MoveFlag.Capture));
    }
  }
};

const generateSliding = (
  position: Position,
  from: number,
  first: number,
  out: Move[],
  capturesOnly: boolean,
  step: number,
) => {
  const { board, turn } = position;
  for (let direction = first; direction < 8; direction += step) {
    for (const to of RAYS[from * 8 + direction] ?? []) {
      const occupant = board[to] ?? 0;
      if (occupant === 0) {
        if (!capturesOnly) out.push(createMove(from, to));
        continue;
      }
      if (occupant >> 3 !== turn) out.push(createMove(from, to, 0, MoveFlag.Capture));
      break;
    }
  }
};

const castlePathClear = (
  board: Uint8Array,
  kingFrom: number,
  kingTo: number,
  rookFrom: number,
  rookTo: number,
): boolean => {
  const low = Math.min(kingFrom, kingTo, rookFrom, rookTo);
  const high = Math.max(kingFrom, kingTo, rookFrom, rookTo);
  for (let square = low; square <= high; square++) {
    if (square !== kingFrom && square !== rookFrom && board[square] !== 0) return false;
  }
  return true;
};

const kingPathSafe = (board: Uint8Array, from: number, to: number, enemy: number): boolean => {
  const step = to > from ? 1 : -1;
  for (let square = from; square !== to; ) {
    square += step;
    if (isSquareAttacked(board, square, enemy as 0 | 1)) return false;
  }
  return true;
};

const generateCastling = (position: Position, out: Move[]) => {
  const { board, turn, castling, rooks } = position;
  const enemy = turn === WHITE ? BLACK : WHITE;
  const base = turn === WHITE ? 0 : 56;
  if (!(castling & (turn === WHITE ? 3 : 12))) return;
  const kingFrom = position.kings[turn] ?? 0;
  if (isSquareAttacked(board, kingFrom, enemy)) return;
  for (const kingSide of [true, false]) {
    const index = castleIndex(turn, kingSide);
    if (!(castling & (1 << index))) continue;
    const rookFrom = rooks[index] ?? -1;
    if (rookFrom < 0 || board[rookFrom] !== makePiece(turn, ROOK)) continue;
    const kingTo = base + (kingSide ? 6 : 2);
    const rookTo = base + (kingSide ? 5 : 3);
    if (!castlePathClear(board, kingFrom, kingTo, rookFrom, rookTo)) continue;
    if (!kingPathSafe(board, kingFrom, kingTo, enemy)) continue;
    out.push(createMove(kingFrom, position.chess960 ? rookFrom : kingTo, 0, MoveFlag.Castle));
  }
};

export const generateMoves = (
  position: Position,
  out: Move[] = [],
  capturesOnly = false,
): Move[] => {
  const { board, turn } = position;
  for (let from = 0; from < 64; from++) {
    const piece = board[from] ?? 0;
    if (piece === 0 || piece >> 3 !== turn) continue;
    switch (piece & 7) {
      case PAWN:
        generatePawn(position, from, out, capturesOnly);
        break;
      case KNIGHT:
        generateSteps(position, from, KNIGHT_TARGETS[from] ?? [], out, capturesOnly);
        break;
      case BISHOP:
        generateSliding(position, from, 1, out, capturesOnly, 2);
        break;
      case ROOK:
        generateSliding(position, from, 0, out, capturesOnly, 2);
        break;
      case QUEEN:
        generateSliding(position, from, 0, out, capturesOnly, 1);
        break;
      case KING:
        generateSteps(position, from, KING_TARGETS[from] ?? [], out, capturesOnly);
        break;
    }
  }
  if (!capturesOnly) generateCastling(position, out);
  return out;
};

const leavesKingSafe = (position: Position, move: Move): boolean => {
  const mover = position.turn;
  const undo = makeMove(position, move);
  const safe = !isSquareAttacked(
    position.board,
    position.kings[mover] ?? 0,
    mover === WHITE ? BLACK : WHITE,
  );
  unmakeMove(position, move, undo);
  return safe;
};

export const legalMoves = (position: Position): Move[] => {
  const legal: Move[] = [];
  for (const move of generateMoves(position)) {
    if (leavesKingSafe(position, move)) legal.push(move);
  }
  return legal;
};

export const legalCaptures = (position: Position): Move[] => {
  const legal: Move[] = [];
  for (const move of generateMoves(position, [], true)) {
    if (leavesKingSafe(position, move)) legal.push(move);
  }
  return legal;
};
