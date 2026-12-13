import type { Board } from "./board";
import { TOTAL_PHASE } from "./tables";
import {
  BISHOP,
  BISHOP_DIRS,
  BLACK,
  KING_OFFSETS,
  KNIGHT,
  KNIGHT_OFFSETS,
  makePiece,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  WHITE,
} from "./types";

// Static evaluation in centipawns from the side to move. Material and piece-square values come
// incrementally from the Board; everything else is computed here and is colour symmetric.

const TEMPO = 12;
const BISHOP_PAIR_MG = 28;
const BISHOP_PAIR_EG = 44;
const DOUBLED_MG = 10;
const DOUBLED_EG = 20;
const ISOLATED_MG = 12;
const ISOLATED_EG = 16;
const SUPPORTED_MG = 5;
const SUPPORTED_EG = 4;
const PASSED_MG = [0, 4, 8, 14, 26, 46, 80, 0] as const;
const PASSED_EG = [0, 10, 18, 32, 56, 96, 150, 0] as const;
const ROOK_OPEN_MG = 22;
const ROOK_OPEN_EG = 12;
const ROOK_SEMI_MG = 10;
const ROOK_SEMI_EG = 8;
const ATTACK_WEIGHT = [0, 0, 2, 2, 3, 5, 0] as const;
const MOBILITY_BASE = [0, 0, 4, 5, 6, 10, 0] as const;
const MOBILITY_MG = [0, 0, 4, 3, 2, 1, 0] as const;
const MOBILITY_EG = [0, 0, 4, 4, 4, 2, 0] as const;
const SHIELD_NEAR = 12;
const SHIELD_FAR = 6;
const SHIELD_MISSING = -14;
const SHIELD_OPEN = -10;

const zone = new Uint8Array(128);
const pawnAttacks = new Uint8Array(128);
const fileCount = new Int8Array(32);
const fileLow = new Int8Array(32).fill(8);
const fileHigh = new Int8Array(32).fill(-1);

export interface EvalTerms {
  mg: number;
  eg: number;
}

const markZone = (b: Board): void => {
  for (let side = 0; side < 2; side++) {
    const king = b.kingSquare(side);
    zone[king] = (zone[king] as number) | (1 << side);
    for (let i = 0; i < 8; i++) {
      const s = king + (KING_OFFSETS[i] as number);
      if ((s & 0x88) === 0) zone[s] = (zone[s] as number) | (1 << side);
    }
  }
};

const clearZone = (b: Board): void => {
  for (let side = 0; side < 2; side++) {
    const king = b.kingSquare(side);
    zone[king] = 0;
    for (let i = 0; i < 8; i++) {
      const s = king + (KING_OFFSETS[i] as number);
      if ((s & 0x88) === 0) zone[s] = 0;
    }
  }
};

const scanPawns = (b: Board): void => {
  fileCount.fill(0);
  fileLow.fill(8);
  fileHigh.fill(-1);
  pawnAttacks.fill(0);
  for (let side = 0; side < 2; side++) {
    const pawn = makePiece(side, PAWN);
    const count = b.pcnt[pawn] as number;
    const forward = side === WHITE ? 16 : -16;
    for (let i = 0; i < count; i++) {
      const sq = b.plist[(pawn << 4) + i] as number;
      const slot = side * 16 + (sq & 7) + 1;
      const rank = sq >> 4;
      fileCount[slot] = (fileCount[slot] as number) + 1;
      if (rank < (fileLow[slot] as number)) fileLow[slot] = rank;
      if (rank > (fileHigh[slot] as number)) fileHigh[slot] = rank;
      for (let k = -1; k <= 1; k += 2) {
        const target = sq + forward + k;
        if ((target & 0x88) === 0)
          pawnAttacks[target] = (pawnAttacks[target] as number) | (1 << side);
      }
    }
  }
};

const pawnStructure = (b: Board, side: number, out: EvalTerms): void => {
  const pawn = makePiece(side, PAWN);
  const count = b.pcnt[pawn] as number;
  const own = side * 16;
  const theirs = (side ^ 1) * 16;
  const forward = side === WHITE ? 16 : -16;
  for (let i = 0; i < count; i++) {
    const sq = b.plist[(pawn << 4) + i] as number;
    const file = (sq & 7) + 1;
    const rank = sq >> 4;
    const relative = side === WHITE ? rank : 7 - rank;
    let mg = 0;
    let eg = 0;
    if ((fileCount[own + file] as number) > 1) {
      mg -= DOUBLED_MG;
      eg -= DOUBLED_EG;
    }
    if (!fileCount[own + file - 1] && !fileCount[own + file + 1]) {
      mg -= ISOLATED_MG;
      eg -= ISOLATED_EG;
    }
    const behind = sq - forward;
    const left = behind - 1;
    const right = behind + 1;
    const supported =
      ((left & 0x88) === 0 && b.sq[left] === pawn) ||
      ((right & 0x88) === 0 && b.sq[right] === pawn);
    if (supported) {
      mg += SUPPORTED_MG;
      eg += SUPPORTED_EG;
    }
    let passed = true;
    for (let f = file - 1; f <= file + 1 && passed; f++) {
      if (!fileCount[theirs + f]) continue;
      if (
        side === WHITE
          ? (fileHigh[theirs + f] as number) > rank
          : (fileLow[theirs + f] as number) < rank
      ) {
        passed = false;
      }
    }
    if (passed) {
      mg += PASSED_MG[relative] as number;
      eg += PASSED_EG[relative] as number;
      const stop = sq + forward;
      if ((stop & 0x88) === 0 && b.sq[stop] !== 0 && b.sq[stop] >> 3 !== side) {
        mg -= (PASSED_MG[relative] as number) >> 2;
        eg -= (PASSED_EG[relative] as number) >> 2;
      }
    }
    if (side === WHITE) {
      out.mg += mg;
      out.eg += eg;
    } else {
      out.mg -= mg;
      out.eg -= eg;
    }
  }
};

const mobilityOf = (
  b: Board,
  side: number,
  type: number,
  out: EvalTerms,
  attack: Int32Array,
): void => {
  const piece = makePiece(side, type);
  const count = b.pcnt[piece] as number;
  const sq = b.sq;
  const enemyPawns = 1 << (side ^ 1);
  const targetZone = 1 << (side ^ 1);
  let total = 0;
  let attackers = 0;
  let weight = 0;
  for (let i = 0; i < count; i++) {
    const from = b.plist[(piece << 4) + i] as number;
    let moves = 0;
    let hits = 0;
    if (type === KNIGHT) {
      for (let k = 0; k < 8; k++) {
        const to = from + (KNIGHT_OFFSETS[k] as number);
        if ((to & 0x88) !== 0) continue;
        const occupant = sq[to] as number;
        if (occupant !== 0 && occupant >> 3 === side) continue;
        if (!((pawnAttacks[to] as number) & enemyPawns)) moves++;
        if ((zone[to] as number) & targetZone) hits++;
      }
    } else {
      const dirs = type === BISHOP ? BISHOP_DIRS : type === ROOK ? ROOK_DIRS : KING_OFFSETS;
      const n = dirs.length;
      for (let d = 0; d < n; d++) {
        const step = dirs[d] as number;
        let to = from + step;
        while ((to & 0x88) === 0) {
          const occupant = sq[to] as number;
          if (occupant !== 0 && occupant >> 3 === side) break;
          if (!((pawnAttacks[to] as number) & enemyPawns)) moves++;
          if ((zone[to] as number) & targetZone) hits++;
          if (occupant !== 0) break;
          to += step;
        }
      }
    }
    total += moves - (MOBILITY_BASE[type] as number);
    if (hits > 0) {
      attackers++;
      weight += (ATTACK_WEIGHT[type] as number) * hits;
    }
  }
  const sign = side === WHITE ? 1 : -1;
  out.mg += sign * total * (MOBILITY_MG[type] as number);
  out.eg += sign * total * (MOBILITY_EG[type] as number);
  attack[side * 2] = (attack[side * 2] as number) + attackers;
  attack[side * 2 + 1] = (attack[side * 2 + 1] as number) + weight;
};

const kingShield = (b: Board, side: number): number => {
  const king = b.kingSquare(side);
  const kingRank = king >> 4;
  const relative = side === WHITE ? kingRank : 7 - kingRank;
  if (relative > 1) return -2 * SHIELD_NEAR;
  const kingFile = king & 7;
  const own = side * 16;
  const theirs = (side ^ 1) * 16;
  let score = 0;
  for (let f = Math.max(0, kingFile - 1); f <= Math.min(7, kingFile + 1); f++) {
    const slot = f + 1;
    let distance = 0;
    if (fileCount[own + slot]) {
      distance =
        side === WHITE
          ? (fileLow[own + slot] as number) - kingRank
          : kingRank - (fileHigh[own + slot] as number);
    }
    if (distance === 1) score += SHIELD_NEAR;
    else if (distance === 2) score += SHIELD_FAR;
    else score += SHIELD_MISSING;
    if (!fileCount[own + slot] && !fileCount[theirs + slot]) score += SHIELD_OPEN;
  }
  return score;
};

const rookFiles = (b: Board, side: number, out: EvalTerms): void => {
  const rook = makePiece(side, ROOK);
  const count = b.pcnt[rook] as number;
  const own = side * 16;
  const theirs = (side ^ 1) * 16;
  let mg = 0;
  let eg = 0;
  for (let i = 0; i < count; i++) {
    const slot = ((b.plist[(rook << 4) + i] as number) & 7) + 1;
    if (fileCount[own + slot]) continue;
    if (fileCount[theirs + slot]) {
      mg += ROOK_SEMI_MG;
      eg += ROOK_SEMI_EG;
    } else {
      mg += ROOK_OPEN_MG;
      eg += ROOK_OPEN_EG;
    }
  }
  out.mg += side === WHITE ? mg : -mg;
  out.eg += side === WHITE ? eg : -eg;
};

const distance = (a: number, b: number): number =>
  Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));

const edgeDistance = (square: number): number => {
  const file = square & 7;
  const rank = square >> 4;
  return Math.min(file, 7 - file) + Math.min(rank, 7 - rank);
};

const mopUp = (b: Board, ahead: number): number => {
  const loser = ahead ^ 1;
  const winnerKing = b.kingSquare(ahead);
  const loserKing = b.kingSquare(loser);
  return (6 - edgeDistance(loserKing)) * 14 + (7 - distance(winnerKing, loserKing)) * 8;
};

const terms: EvalTerms = { mg: 0, eg: 0 };
const attackInfo = new Int32Array(4);
const SAFETY = new Int16Array(64).map((_, index) => Math.min((index * index) >> 1, 400));

const nonPawnMaterial = (b: Board, side: number): number =>
  ((b.pcnt[makePiece(side, KNIGHT)] as number) + (b.pcnt[makePiece(side, BISHOP)] as number)) * 3 +
  (b.pcnt[makePiece(side, ROOK)] as number) * 5 +
  (b.pcnt[makePiece(side, QUEEN)] as number) * 9;

export const evaluate = (b: Board): number => {
  terms.mg = b.mg;
  terms.eg = b.eg;
  attackInfo.fill(0);
  scanPawns(b);
  markZone(b);
  pawnStructure(b, WHITE, terms);
  pawnStructure(b, BLACK, terms);
  for (let side = 0; side < 2; side++) {
    mobilityOf(b, side, KNIGHT, terms, attackInfo);
    mobilityOf(b, side, BISHOP, terms, attackInfo);
    mobilityOf(b, side, ROOK, terms, attackInfo);
    mobilityOf(b, side, QUEEN, terms, attackInfo);
    rookFiles(b, side, terms);
  }
  clearZone(b);
  if ((b.pcnt[makePiece(WHITE, BISHOP)] as number) >= 2) {
    terms.mg += BISHOP_PAIR_MG;
    terms.eg += BISHOP_PAIR_EG;
  }
  if ((b.pcnt[makePiece(BLACK, BISHOP)] as number) >= 2) {
    terms.mg -= BISHOP_PAIR_MG;
    terms.eg -= BISHOP_PAIR_EG;
  }
  terms.mg += kingShield(b, WHITE) - kingShield(b, BLACK);
  for (let side = 0; side < 2; side++) {
    const attackers = attackInfo[side * 2] as number;
    const weight = attackInfo[side * 2 + 1] as number;
    if (attackers >= 2) {
      const penalty = SAFETY[Math.min(weight, 63)] as number;
      terms.mg += side === WHITE ? penalty : -penalty;
    }
  }
  const npmWhite = nonPawnMaterial(b, WHITE);
  const npmBlack = nonPawnMaterial(b, BLACK);
  if (npmBlack === 0 && npmWhite >= 5) terms.eg += mopUp(b, WHITE);
  if (npmWhite === 0 && npmBlack >= 5) terms.eg -= mopUp(b, BLACK);
  let eg = terms.eg;
  const whitePawns = b.pcnt[makePiece(WHITE, PAWN)] as number;
  const blackPawns = b.pcnt[makePiece(BLACK, PAWN)] as number;
  if (eg > 0 && whitePawns === 0 && npmWhite - npmBlack < 4) eg = (eg / 8) | 0;
  if (eg < 0 && blackPawns === 0 && npmBlack - npmWhite < 4) eg = (eg / 8) | 0;
  const phase = Math.min(b.phase, TOTAL_PHASE);
  const blended = ((terms.mg * phase + eg * (TOTAL_PHASE - phase)) / TOTAL_PHASE) | 0;
  return b.turn === WHITE ? blended + TEMPO : -blended + TEMPO;
};
