import { KING_TARGETS, KNIGHT_TARGETS, ray } from "../attacks";
import { BISHOP, BLACK, KING, KNIGHT, PAWN, type Position, QUEEN, WHITE } from "../types";
import { KING_END, MATERIAL, PST } from "./pst";

const ENDGAME_MATERIAL = 1300;
const BISHOP_PAIR = 30;
const PASSED_BONUS = [0, 10, 20, 35, 60, 100, 150, 0];
const SHIELD_BONUS = 12;
const MOBILITY_WEIGHT = [0, 0, 4, 5, 2, 1, 0];

const mobility = (position: Position, square: number, type: number, color: number): number => {
  const { board } = position;
  let count = 0;
  if (type === KNIGHT) {
    for (const target of KNIGHT_TARGETS[square] ?? []) {
      const occupant = board[target] ?? 0;
      if (occupant === 0 || occupant >> 3 !== color) count++;
    }
    return count;
  }
  const first = type === BISHOP ? 1 : 0;
  const step = type === QUEEN ? 1 : 2;
  for (let direction = first; direction < 8; direction += step) {
    for (const target of ray(square, direction)) {
      const occupant = board[target] ?? 0;
      if (occupant === 0) {
        count++;
        continue;
      }
      if (occupant >> 3 !== color) count++;
      break;
    }
  }
  return count;
};

const shield = (position: Position, color: number): number => {
  const king = position.kings[color] ?? 0;
  const file = king & 7;
  const rank = king >> 3;
  const forward = color === WHITE ? 1 : -1;
  const pawn = PAWN | (color << 3);
  let bonus = 0;
  for (let df = -1; df <= 1; df++) {
    const f = file + df;
    if (f < 0 || f > 7) continue;
    for (let step = 1; step <= 2; step++) {
      const r = rank + forward * step;
      if (r < 0 || r > 7) continue;
      if (position.board[r * 8 + f] === pawn) {
        bonus += step === 1 ? SHIELD_BONUS : SHIELD_BONUS / 2;
        break;
      }
    }
  }
  let nearby = 0;
  for (const target of KING_TARGETS[king] ?? []) {
    const occupant = position.board[target] ?? 0;
    if (occupant !== 0 && occupant >> 3 !== color) nearby++;
  }
  return bonus - nearby * 8;
};

const isPassed = (position: Position, square: number, color: number): boolean => {
  const file = square & 7;
  const rank = square >> 3;
  const enemyPawn = PAWN | ((color === WHITE ? BLACK : WHITE) << 3);
  const forward = color === WHITE ? 1 : -1;
  for (let r = rank + forward; r >= 0 && r < 8; r += forward) {
    for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1); f++) {
      if (position.board[r * 8 + f] === enemyPawn) return false;
    }
  }
  return true;
};

export const evaluate = (position: Position, extras: boolean): number => {
  const totals = [0, 0];
  const pieces = [0, 0];
  const bishops = [0, 0];
  const board = position.board;
  for (let square = 0; square < 64; square++) {
    const piece = board[square] ?? 0;
    if (piece === 0) continue;
    const color = piece >> 3;
    const type = piece & 7;
    if (type === KING) continue;
    totals[color] =
      (totals[color] ?? 0) + (MATERIAL[type] ?? 0) + (PST[color]?.[type]?.[square] ?? 0);
    if (type !== PAWN) pieces[color] = (pieces[color] ?? 0) + (MATERIAL[type] ?? 0);
    if (type === BISHOP) bishops[color] = (bishops[color] ?? 0) + 1;
    if (extras) {
      const weight = MOBILITY_WEIGHT[type] ?? 0;
      if (weight > 0)
        totals[color] = (totals[color] ?? 0) + weight * mobility(position, square, type, color);
      if (type === PAWN && isPassed(position, square, color)) {
        const relative = color === WHITE ? square >> 3 : 7 - (square >> 3);
        totals[color] = (totals[color] ?? 0) + (PASSED_BONUS[relative] ?? 0);
      }
    }
  }
  const endgame = (pieces[0] ?? 0) <= ENDGAME_MATERIAL && (pieces[1] ?? 0) <= ENDGAME_MATERIAL;
  for (const color of [WHITE, BLACK]) {
    const square = position.kings[color] ?? 0;
    const table = endgame ? KING_END[color] : PST[color]?.[KING];
    totals[color] = (totals[color] ?? 0) + (table?.[square] ?? 0);
    if (extras) {
      if ((bishops[color] ?? 0) >= 2) totals[color] = (totals[color] ?? 0) + BISHOP_PAIR;
      if (!endgame) totals[color] = (totals[color] ?? 0) + shield(position, color);
    }
  }
  const score = (totals[WHITE] ?? 0) - (totals[BLACK] ?? 0);
  return position.turn === WHITE ? score : -score;
};
