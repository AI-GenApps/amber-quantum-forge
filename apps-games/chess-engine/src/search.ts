import { givesDirectCheck } from "./check-table";
import { evaluate } from "./eval";
import { generate, generateCaptures } from "./movegen";
import type { SearchState } from "./search-state";
import { SCORE_BAD_CAPTURE } from "./search-state";
import { BOUND_EXACT, BOUND_LOWER, BOUND_UPPER } from "./tt";
import {
  F_CAPTURE,
  F_CASTLE,
  F_EP,
  INFINITY,
  MATE,
  MATE_BOUND,
  MAX_MOVES,
  MAX_PLY,
  movePromo,
} from "./types";

export const CONTINUE = 0x7fffffff;
export const NO_EVAL = 32001;

const LMR = new Int8Array(64 * 64);
for (let depth = 1; depth < 64; depth++) {
  for (let count = 1; count < 64; count++) {
    LMR[depth * 64 + count] = Math.floor(0.55 + (Math.log(depth) * Math.log(count)) / 2.1);
  }
}

const VICTIM_VALUE = [0, 100, 320, 330, 500, 900, 0, 0] as const;

export const quiescence = (
  s: SearchState,
  alphaIn: number,
  beta: number,
  ply: number,
  qdepth = 0,
): number => {
  s.nodes++;
  if ((s.nodes & 2047) === 0) s.checkLimits();
  if (s.aborted) return 0;
  if (ply > s.seldepth) s.seldepth = ply;
  s.pvLength[ply] = 0;
  const b = s.board;
  if (ply >= MAX_PLY - 1) return evaluate(b);
  let alpha = alphaIn;
  const inCheck = b.inCheck();
  const index = s.tt.probe(b.hashLo, b.hashHi);
  let standPat = -INFINITY;
  if (index >= 0) {
    const score = s.tt.scoreAt(index, ply);
    const flag = (s.tt.flags[index] as number) & 3;
    if (
      flag === BOUND_EXACT ||
      (flag === BOUND_LOWER && score >= beta) ||
      (flag === BOUND_UPPER && score <= alpha)
    ) {
      return score;
    }
  }
  if (!inCheck) {
    standPat = index >= 0 ? (s.tt.evals[index] as number) : evaluate(b);
    if (index >= 0 && standPat === NO_EVAL) standPat = evaluate(b);
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
  }
  const base = ply * MAX_MOVES;
  const end = inCheck ? generate(b, s.moves, base) : generateCaptures(b, s.moves, base);
  const count = end - base;
  s.scoreMoves(base, count, 0, ply);
  let best = standPat;
  let legal = 0;
  for (let i = 0; i < count; i++) {
    const move = s.pick(base, count, i);
    if (!inCheck) {
      if ((s.scores[base + i] as number) < SCORE_BAD_CAPTURE + 5000) continue;
      if (!movePromo(move)) {
        const victim = move & F_EP ? 1 : (b.sq[(move >> 7) & 127] as number) & 7;
        if (standPat + (VICTIM_VALUE[victim] as number) + 200 <= alpha) continue;
      }
    }
    if (!b.make(move)) continue;
    legal++;
    const score = -quiescence(s, -beta, -alpha, ply + 1, qdepth + 1);
    b.unmake();
    if (s.aborted) return 0;
    if (score > best) {
      best = score;
      if (score > alpha) {
        alpha = score;
        if (score >= beta) break;
      }
    }
  }
  if (!inCheck && qdepth === 0 && best < beta) {
    const enemyKing = b.kingSquare(b.turn ^ 1);
    const quietBase = base + count;
    const end2 = generate(b, s.moves, quietBase);
    for (let i = quietBase; i < end2; i++) {
      const move = s.moves[i] as number;
      if (move & (F_CAPTURE | F_CASTLE) || movePromo(move) !== 0) continue;
      if (!givesDirectCheck(b, b.sq[move & 127] as number, (move >> 7) & 127, enemyKing)) continue;
      if (!b.make(move)) continue;
      const score = -quiescence(s, -beta, -alpha, ply + 1, qdepth + 1);
      b.unmake();
      if (s.aborted) return 0;
      if (score > best) {
        best = score;
        if (score > alpha) {
          alpha = score;
          if (score >= beta) break;
        }
      }
    }
  }
  if (inCheck && legal === 0) return -MATE + ply;
  s.tt.store(
    b.hashLo,
    b.hashHi,
    0,
    best,
    best >= beta ? BOUND_LOWER : best > alphaIn ? BOUND_EXACT : BOUND_UPPER,
    0,
    inCheck ? NO_EVAL : standPat,
    ply,
  );
  return best;
};

// Work shared by the plain and the sliced search: draws, table cutoffs, static eval, razoring and
// reverse futility. Returns a score to return at once, or CONTINUE.
export const enterNode = (
  s: SearchState,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
): number => {
  const b = s.board;
  s.pvLength[ply] = 0;
  if (ply > s.seldepth) s.seldepth = ply;
  const inCheck = b.inCheck();
  s.inCheckAt[ply] = inCheck ? 1 : 0;
  if (ply > 0) {
    if (s.isDraw(ply)) return 0;
    if (ply >= MAX_PLY - 1) return inCheck ? 0 : evaluate(b);
  }
  const isPv = beta - alpha > 1;
  const index = s.tt.probe(b.hashLo, b.hashHi);
  let ttEval = NO_EVAL;
  s.ttMoveAt[ply] = 0;
  if (index >= 0) {
    s.ttMoveAt[ply] = s.tt.moves[index] as number;
    ttEval = s.tt.evals[index] as number;
    if (!isPv && (s.tt.depths[index] as number) >= depth) {
      const score = s.tt.scoreAt(index, ply);
      const flag = (s.tt.flags[index] as number) & 3;
      if (
        flag === BOUND_EXACT ||
        (flag === BOUND_LOWER && score >= beta) ||
        (flag === BOUND_UPPER && score <= alpha)
      ) {
        return score;
      }
    }
  }
  if (inCheck) {
    s.staticEval[ply] = NO_EVAL;
    return CONTINUE;
  }
  const value = ttEval !== NO_EVAL ? ttEval : evaluate(b);
  s.staticEval[ply] = value;
  if (!isPv && ply > 0 && beta > -MATE_BOUND && beta < MATE_BOUND) {
    if (depth <= 2 && value + 280 + 120 * depth <= alpha) {
      const score = quiescence(s, alpha, alpha + 1, ply);
      if (score <= alpha) return score;
    }
    if (depth <= 7 && value - 82 * depth >= beta) return value;
  }
  return CONTINUE;
};

export const canNullMove = (
  s: SearchState,
  depth: number,
  beta: number,
  ply: number,
  nullOk: boolean,
): boolean => {
  const b = s.board;
  return (
    nullOk &&
    depth >= 3 &&
    ply > 0 &&
    s.inCheckAt[ply] === 0 &&
    (s.staticEval[ply] as number) >= beta &&
    beta > -MATE_BOUND &&
    b.hasNonPawnMaterial(b.turn)
  );
};

export const nullReduction = (s: SearchState, depth: number, beta: number, ply: number): number =>
  3 + (depth >> 2) + Math.min(2, (((s.staticEval[ply] as number) - beta) / 190) | 0);

export interface MoveContext {
  move: number;
  isQuiet: boolean;
  isBad: boolean;
}

// Skip decisions made before the move is played: late-move pruning and futility.
export const prunes = (
  s: SearchState,
  depth: number,
  alpha: number,
  ply: number,
  isPv: boolean,
  quietsTried: number,
  best: number,
  isQuiet: boolean,
  isBad: boolean,
): boolean => {
  if (isPv || s.inCheckAt[ply] === 1 || best <= -MATE_BOUND || alpha >= MATE_BOUND) return false;
  const improving = isImproving(s, ply);
  if (isQuiet) {
    if (depth <= 6 && quietsTried >= (3 + depth * depth) / (improving ? 1 : 2)) return true;
    if (depth <= 5 && (s.staticEval[ply] as number) + 90 + 95 * depth <= alpha) return true;
  } else if (isBad && depth <= 3) {
    return true;
  }
  return false;
};

export const isImproving = (s: SearchState, ply: number): boolean =>
  ply >= 2 &&
  (s.staticEval[ply - 2] as number) !== NO_EVAL &&
  (s.staticEval[ply] as number) !== NO_EVAL &&
  (s.staticEval[ply] as number) > (s.staticEval[ply - 2] as number);

export const reduction = (
  s: SearchState,
  depth: number,
  moveCount: number,
  newDepth: number,
  ply: number,
  isPv: boolean,
  move: number,
  piece: number,
): number => {
  let r = LMR[Math.min(depth, 63) * 64 + Math.min(moveCount, 63)] as number;
  if (isPv) r--;
  if (!isImproving(s, ply)) r++;
  const h = s.history[(piece << 7) | ((move >> 7) & 127)] as number;
  if (h > 6000) r--;
  else if (h < -3000) r++;
  return Math.max(0, Math.min(r, newDepth - 1));
};

export const isCapture = (move: number): boolean => (move & F_CAPTURE) !== 0;

// Plain recursive search used below the sliced part of the tree. It never yields, so a subtree
// finishes within a millisecond or two and the caller can still honour stop.
export const search = (
  s: SearchState,
  depth: number,
  alphaIn: number,
  betaIn: number,
  ply: number,
  nullOk: boolean,
): number => {
  if (depth <= 0) return quiescence(s, alphaIn, betaIn, ply);
  s.nodes++;
  if ((s.nodes & 2047) === 0) s.checkLimits();
  if (s.aborted) return 0;
  const b = s.board;
  let alpha = alphaIn;
  let beta = betaIn;
  if (ply > 0) {
    alpha = Math.max(alpha, -MATE + ply);
    beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;
  }
  const cut = enterNode(s, depth, alpha, beta, ply);
  if (cut !== CONTINUE) return cut;
  const isPv = beta - alpha > 1;
  const inCheck = s.inCheckAt[ply] === 1;
  if (canNullMove(s, depth, beta, ply, nullOk)) {
    s.moveKey[ply] = 0;
    b.makeNull();
    const score = -search(
      s,
      depth - 1 - nullReduction(s, depth, beta, ply),
      -beta,
      -beta + 1,
      ply + 1,
      false,
    );
    b.unmakeNull();
    if (s.aborted) return 0;
    if (score >= beta) return score >= MATE_BOUND ? beta : score;
  }
  const ttMove = s.ttMoveAt[ply] as number;
  let searchDepth = depth;
  if (ttMove === 0 && depth >= 5) searchDepth = depth - 1;
  const base = ply * MAX_MOVES;
  const count = generate(b, s.moves, base) - base;
  s.scoreMoves(base, count, ttMove, ply);
  const quietBase = ply * 64;
  let quietCount = 0;
  let moveCount = 0;
  let best = -INFINITY;
  let bestMove = 0;
  const origAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const move = s.pick(base, count, i);
    const piece = b.sq[move & 127] as number;
    const noisy = (move & F_CAPTURE) !== 0 || movePromo(move) !== 0;
    const isBad = noisy && (s.scores[base + i] as number) < SCORE_BAD_CAPTURE + 5000;
    if (!b.make(move)) continue;
    const givesCheck = b.inCheck();
    if (
      moveCount > 0 &&
      !givesCheck &&
      prunes(s, searchDepth, alpha, ply, isPv, quietCount, best, !noisy, isBad)
    ) {
      b.unmake();
      continue;
    }
    moveCount++;
    const newDepth = searchDepth - 1 + (givesCheck && ply < MAX_PLY / 2 ? 1 : 0);
    s.moveKey[ply] = (piece << 7) | ((move >> 7) & 127);
    let score: number;
    if (moveCount === 1) {
      score = -search(s, newDepth, -beta, -alpha, ply + 1, true);
    } else {
      let r = 0;
      if (searchDepth >= 3 && moveCount >= 3 && (!noisy || isBad) && !inCheck && !givesCheck) {
        r = reduction(s, searchDepth, moveCount, newDepth, ply, isPv, move, piece);
      }
      score = -search(s, newDepth - r, -alpha - 1, -alpha, ply + 1, true);
      if (score > alpha && r > 0) score = -search(s, newDepth, -alpha - 1, -alpha, ply + 1, true);
      if (score > alpha && score < beta) score = -search(s, newDepth, -beta, -alpha, ply + 1, true);
    }
    b.unmake();
    if (s.aborted) return 0;
    if (!noisy && quietCount < 64) s.quiets[quietBase + quietCount++] = move;
    if (score > best) {
      best = score;
      bestMove = move;
      if (score > alpha) {
        alpha = score;
        if (isPv) s.storePv(ply, move);
        if (score >= beta) {
          if (!noisy) s.updateQuietCutoff(ply, depth, move, quietBase, quietCount);
          break;
        }
      }
    }
  }
  if (moveCount === 0) return inCheck ? -MATE + ply : 0;
  const bound = best >= beta ? BOUND_LOWER : best > origAlpha ? BOUND_EXACT : BOUND_UPPER;
  s.tt.store(
    b.hashLo,
    b.hashHi,
    depth,
    best,
    bound,
    bestMove,
    inCheck ? NO_EVAL : (s.staticEval[ply] as number),
    ply,
  );
  return best;
};
