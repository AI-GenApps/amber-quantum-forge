import { generate } from "./movegen";
import {
  CONTINUE,
  canNullMove,
  enterNode,
  NO_EVAL,
  nullReduction,
  prunes,
  reduction,
  search,
} from "./search";
import {
  type InfoLine,
  SCORE_BAD_CAPTURE,
  SCORE_TT,
  type SearchLimits,
  type SearchResult,
  type SearchState,
} from "./search-state";
import { BOUND_EXACT, BOUND_LOWER, BOUND_UPPER } from "./tt";
import { F_CAPTURE, INFINITY, MATE, MATE_BOUND, MAX_MOVES, MAX_PLY, movePromo } from "./types";

// Nodes this close to the leaves run in plain recursion; nodes above run as generators that can
// hand control back to the event loop between slices.
export const SYNC_DEPTH = 3;
export const SLICE_MS = 8;

type Deep = Generator<void, number>;

function* searchDeep(
  s: SearchState,
  depth: number,
  alphaIn: number,
  betaIn: number,
  ply: number,
  nullOk: boolean,
): Deep {
  if (ply > 0 && depth <= SYNC_DEPTH) return search(s, depth, alphaIn, betaIn, ply, nullOk);
  s.nodes++;
  if ((++s.deepNodes & 3) === 0 && performance.now() - s.sliceStart >= SLICE_MS) {
    yield;
    s.sliceStart = performance.now();
    s.checkLimits();
  }
  if ((s.nodes & 2047) === 0) s.checkLimits();
  if (s.aborted) return 0;
  const b = s.board;
  const isRoot = ply === 0;
  let alpha = alphaIn;
  let beta = betaIn;
  if (!isRoot) {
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
    const score = -(yield* searchDeep(
      s,
      depth - 1 - nullReduction(s, depth, beta, ply),
      -beta,
      -beta + 1,
      ply + 1,
      false,
    ));
    b.unmakeNull();
    if (s.aborted) return 0;
    if (score >= beta) return score >= MATE_BOUND ? beta : score;
  }
  const ttMove = s.ttMoveAt[ply] as number;
  const searchDepth = ttMove === 0 && depth >= 5 && !isRoot ? depth - 1 : depth;
  const base = ply * MAX_MOVES;
  const count = generate(b, s.moves, base) - base;
  s.scoreMoves(base, count, ttMove, ply);
  if (isRoot) orderRoot(s, base, count);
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
      !isRoot &&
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
      score = -(yield* searchDeep(s, newDepth, -beta, -alpha, ply + 1, true));
    } else {
      let r = 0;
      if (searchDepth >= 3 && moveCount >= 3 && (!noisy || isBad) && !inCheck && !givesCheck) {
        r = reduction(s, searchDepth, moveCount, newDepth, ply, isPv, move, piece);
      }
      score = -(yield* searchDeep(s, newDepth - r, -alpha - 1, -alpha, ply + 1, true));
      if (score > alpha && r > 0)
        score = -(yield* searchDeep(s, newDepth, -alpha - 1, -alpha, ply + 1, true));
      if (score > alpha && score < beta)
        score = -(yield* searchDeep(s, newDepth, -beta, -alpha, ply + 1, true));
    }
    b.unmake();
    if (s.aborted) return 0;
    if (isRoot) {
      s.iterMoves[s.iterCount] = move;
      s.iterScores[s.iterCount++] = score;
    }
    if (!noisy && quietCount < 64) s.quiets[quietBase + quietCount++] = move;
    if (score > best) {
      best = score;
      bestMove = move;
      if (score > alpha) {
        alpha = score;
        if (isPv) s.storePv(ply, move);
        if (isRoot) {
          s.rootBest = move;
          s.rootBestSet = true;
        }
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
}

const orderRoot = (s: SearchState, base: number, count: number): void => {
  if (s.rootCount === 0) return;
  for (let i = base; i < base + count; i++) {
    const move = s.moves[i] as number;
    for (let k = 0; k < s.rootCount; k++) {
      if (s.rootOrder[k] === move) {
        s.scores[i] = SCORE_TT * 2 - k;
        break;
      }
    }
  }
};

export const mateDistance = (score: number): number =>
  score > 0 ? (MATE - score + 1) >> 1 : -((MATE + score + 1) >> 1);

export interface IterateOptions {
  limits: SearchLimits;
  softMs: number;
  onInfo: (info: InfoLine) => void;
}

const legalRootMoves = (s: SearchState): number => {
  const b = s.board;
  const count = generate(b, s.moves, 0);
  let legal = 0;
  for (let i = 0; i < count; i++) {
    const move = s.moves[i] as number;
    if (!b.make(move)) continue;
    b.unmake();
    s.rootOrder[legal++] = move;
  }
  return legal;
};

const reorderRoot = (s: SearchState, best: number): void => {
  const n = s.iterCount;
  const order: number[] = [];
  for (let i = 0; i < n; i++) order.push(i);
  order.sort((a, c) => (s.iterScores[c] as number) - (s.iterScores[a] as number) || a - c);
  let k = 0;
  const seen = new Set<number>();
  if (best !== 0) {
    s.rootOrder[k++] = best;
    seen.add(best);
  }
  for (const index of order) {
    const move = s.iterMoves[index] as number;
    if (seen.has(move)) continue;
    seen.add(move);
    s.rootOrder[k++] = move;
  }
  for (let i = 0; i < s.rootCount; i++) {
    const old = s.rootOrder[i] as number;
    if (!seen.has(old) && k < s.rootCount) s.rootOrder[k++] = old;
  }
};

export function* iterate(s: SearchState, options: IterateOptions): Generator<void, SearchResult> {
  const { limits, onInfo } = options;
  const b = s.board;
  s.nodes = 0;
  s.aborted = false;
  s.rootHply = b.hply;
  s.rootCount = 0;
  s.startTime = performance.now();
  s.sliceStart = s.startTime;
  s.tt.newSearch();
  s.ageHistory();
  const legalCount = legalRootMoves(s);
  const result: SearchResult = {
    bestMove: 0,
    ponderMove: 0,
    score: 0,
    depth: 0,
    seldepth: 0,
    nodes: 0,
    time: 0,
    pv: [],
  };
  if (legalCount === 0) {
    result.score = b.inCheck() ? -MATE : 0;
    return result;
  }
  s.rootCount = legalCount;
  let bestMove = s.rootOrder[0] as number;
  let score = 0;
  let pv: number[] = [bestMove];
  const maxDepth = Math.min(limits.depth ?? MAX_PLY - 8, MAX_PLY - 8);
  for (let depth = 1; depth <= maxDepth; depth++) {
    s.seldepth = 0;
    s.canAbort = depth > 1;
    let delta = depth >= 5 ? 14 : INFINITY;
    let alpha = depth >= 5 ? Math.max(-INFINITY, score - delta) : -INFINITY;
    let beta = depth >= 5 ? Math.min(INFINITY, score + delta) : INFINITY;
    let finished = false;
    for (;;) {
      s.iterCount = 0;
      s.rootBestSet = false;
      const value: number = yield* searchDeep(s, depth, alpha, beta, 0, false);
      if (s.aborted) {
        if (s.rootBestSet) {
          bestMove = s.rootBest;
          pv = readPv(s, bestMove);
        }
        break;
      }
      const bound = value <= alpha ? "upper" : value >= beta ? "lower" : "exact";
      if (bound !== "upper") {
        bestMove = s.pvTable[0] as number;
        pv = readPv(s, bestMove);
      }
      score = value;
      if (bound === "exact") {
        finished = true;
        break;
      }
      onInfo(makeInfo(s, depth, value, bound, pv));
      if (bound === "upper") {
        beta = (alpha + beta) >> 1;
        alpha = Math.max(-INFINITY, value - delta);
      } else {
        beta = Math.min(INFINITY, value + delta);
      }
      delta += delta >> 1;
      if (Math.abs(value) >= MATE_BOUND) {
        alpha = -INFINITY;
        beta = INFINITY;
      }
    }
    if (!finished) break;
    result.depth = depth;
    reorderRoot(s, bestMove);
    onInfo(makeInfo(s, depth, score, "exact", pv));
    if (limits.depth !== undefined && depth >= limits.depth) break;
    const elapsed = performance.now() - s.startTime;
    if (elapsed >= options.softMs) break;
    if (!limits.infinite && Math.abs(score) >= MATE_BOUND && (MATE - Math.abs(score)) * 2 <= depth)
      break;
    if (legalCount === 1 && !limits.infinite && limits.depth === undefined) break;
  }
  s.canAbort = true;
  result.bestMove = bestMove;
  result.score = score;
  result.seldepth = s.seldepth;
  result.nodes = s.nodes;
  result.time = Math.round(performance.now() - s.startTime);
  result.pv = pv;
  result.ponderMove = pv[1] ?? 0;
  return result;
}

const readPv = (s: SearchState, first: number): number[] => {
  const length = s.pvLength[0] as number;
  const pv: number[] = [];
  for (let i = 0; i < length; i++) pv.push(s.pvTable[i] as number);
  if (pv[0] !== first) return [first];
  return pv;
};

const makeInfo = (
  s: SearchState,
  depth: number,
  score: number,
  bound: "exact" | "lower" | "upper",
  pv: number[],
): InfoLine => {
  const time = Math.max(1, Math.round(performance.now() - s.startTime));
  return {
    depth,
    seldepth: Math.max(s.seldepth, depth),
    score,
    bound,
    nodes: s.nodes,
    nps: Math.round((s.nodes * 1000) / time),
    time,
    pv,
    hashfull: s.tt.hashfull(),
  };
};

export const drive = async (
  gen: Generator<void, SearchResult>,
  s: SearchState,
  yieldNow: () => Promise<void>,
): Promise<SearchResult> => {
  for (;;) {
    s.sliceStart = performance.now();
    const step = gen.next();
    if (step.done) return step.value;
    await yieldNow();
  }
};

export const driveSync = (gen: Generator<void, SearchResult>): SearchResult => {
  for (;;) {
    const step = gen.next();
    if (step.done) return step.value;
  }
};
