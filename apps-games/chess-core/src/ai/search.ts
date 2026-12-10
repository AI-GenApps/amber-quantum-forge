import { isSquareAttacked } from "../attacks";
import { generateMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import type { Rng } from "../rng";
import { BLACK, type Move, type Position, packMove, WHITE } from "../types";
import { evaluate } from "./eval";
import { moveScore, pickBest, recordCutoff, scoreMoves } from "./ordering";
import { INFINITY, MATE, MATE_BOUND, MAX_PLY, type SearchConfig, type SearchState } from "./state";
import { createTable, probe, store, TT_EXACT, TT_LOWER, TT_UPPER } from "./tt";

export type { SearchConfig } from "./state";
export { INFINITY, MATE } from "./state";

export interface RootScore {
  readonly move: Move;
  readonly score: number;
}

export interface SearchResult {
  readonly scores: readonly RootScore[];
  readonly depth: number;
  readonly nodes: number;
  readonly aborted: boolean;
}

const enemy = (color: number) => (color === WHITE ? BLACK : WHITE);

const kingAttacked = (position: Position, color: number): boolean =>
  isSquareAttacked(position.board, position.kings[color] ?? 0, enemy(color));

const countNode = (state: SearchState): boolean => {
  if (++state.nodes > state.config.nodeBudget) {
    state.aborted = true;
    return false;
  }
  return true;
};

const isRepeat = (state: SearchState, position: Position, ply: number): boolean => {
  const limit = Math.min(ply, position.halfmove);
  for (let back = 2; back <= limit; back += 2) {
    if (state.path[ply - back] === position.hash) return true;
  }
  return state.prior.has(position.hash);
};

const quiesce = (
  state: SearchState,
  position: Position,
  alphaIn: number,
  beta: number,
  ply: number,
  qply: number,
): number => {
  if (!countNode(state)) return 0;
  let alpha = alphaIn;
  const standPat = evaluate(position, state.config.extras);
  if (qply >= state.config.quiescenceDepth || ply >= MAX_PLY - 1) return standPat;
  if (standPat >= beta) return standPat;
  if (standPat > alpha) alpha = standPat;
  const moves = generateMoves(position, [], true);
  const scores = scoreMoves(state, position, moves, 0, ply);
  let best = standPat;
  for (let i = 0; i < moves.length; i++) {
    const move = pickBest(moves, scores, i);
    if (!move) break;
    const mover = position.turn;
    const undo = makeMove(position, move);
    if (kingAttacked(position, mover)) {
      unmakeMove(position, move, undo);
      continue;
    }
    const score = -quiesce(state, position, -beta, -alpha, ply + 1, qply + 1);
    unmakeMove(position, move, undo);
    if (state.aborted) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
};

const fromTable = (score: number, ply: number) =>
  score > MATE_BOUND ? score - ply : score < -MATE_BOUND ? score + ply : score;
const toTable = (score: number, ply: number) =>
  score > MATE_BOUND ? score + ply : score < -MATE_BOUND ? score - ply : score;

const negamax = (
  state: SearchState,
  position: Position,
  depthIn: number,
  alphaIn: number,
  betaIn: number,
  ply: number,
): number => {
  const { config, table } = state;
  state.path[ply] = position.hash;
  const check = kingAttacked(position, position.turn);
  const depth = check && config.checkExtension && ply < MAX_PLY / 2 ? depthIn + 1 : depthIn;
  if (depth <= 0) {
    if (config.quiescenceDepth > 0) return quiesce(state, position, alphaIn, betaIn, ply, 0);
    return countNode(state) ? evaluate(position, config.extras) : 0;
  }
  if (!countNode(state)) return 0;
  if (ply > 0 && (position.halfmove >= 100 || isRepeat(state, position, ply))) return 0;
  let alpha = alphaIn;
  const beta = betaIn;
  let ttMove = 0;
  if (table) {
    const index = probe(table, position.hash);
    if (index >= 0) {
      ttMove = table.moves[index] ?? 0;
      if ((table.depths[index] ?? 0) >= depth && ply > 0) {
        const score = fromTable(table.scores[index] ?? 0, ply);
        const flag = table.flags[index];
        if (flag === TT_EXACT) return score;
        if (flag === TT_LOWER && score >= beta) return score;
        if (flag === TT_UPPER && score <= alpha) return score;
      }
    }
  }
  const moves = generateMoves(position);
  const scores = scoreMoves(state, position, moves, ttMove, ply);
  let best = -INFINITY;
  let bestMove = 0;
  let legal = 0;
  for (let i = 0; i < moves.length; i++) {
    const move = pickBest(moves, scores, i);
    if (!move) break;
    const mover = position.turn;
    const undo = makeMove(position, move);
    if (kingAttacked(position, mover)) {
      unmakeMove(position, move, undo);
      continue;
    }
    legal++;
    const score = -negamax(state, position, depth - 1, -beta, -alpha, ply + 1);
    unmakeMove(position, move, undo);
    if (state.aborted) return 0;
    if (score > best) {
      best = score;
      bestMove = packMove(move);
    }
    if (score > alpha) alpha = score;
    if (alpha >= beta) {
      recordCutoff(state, position, move, depth, ply);
      break;
    }
  }
  if (legal === 0) return check ? -MATE + ply : 0;
  if (table) {
    const flag = best <= alphaIn ? TT_UPPER : best >= beta ? TT_LOWER : TT_EXACT;
    store(table, position.hash, Math.min(depth, 100), toTable(best, ply), flag, bestMove);
  }
  return best;
};

interface RootOutcome {
  readonly scores: RootScore[];
  readonly complete: boolean;
}

const searchRoot = (
  state: SearchState,
  position: Position,
  order: readonly Move[],
  depth: number,
): RootOutcome => {
  const margin = state.config.margin;
  const found: RootScore[] = [];
  let best = -INFINITY;
  let complete = true;
  for (const move of order) {
    const undo = makeMove(position, move);
    const floor = found.length === 0 ? -INFINITY : best - margin - 1;
    const score = -negamax(state, position, depth - 1, -INFINITY, -floor, 1);
    unmakeMove(position, move, undo);
    if (state.aborted) {
      complete = false;
      break;
    }
    if (score > floor) {
      found.push({ move, score });
      if (score > best) best = score;
    }
  }
  return { scores: found.filter((entry) => entry.score >= best - margin), complete };
};

const initialOrder = (
  state: SearchState,
  position: Position,
  moves: readonly Move[],
  rng: Rng,
): Move[] => {
  const shuffled = [...moves];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = shuffled[i];
    const b = shuffled[j];
    if (a && b) {
      shuffled[i] = b;
      shuffled[j] = a;
    }
  }
  const keyed = shuffled.map((move) => ({ move, score: moveScore(state, position, move, 0, 0) }));
  return keyed.sort((a, b) => b.score - a.score).map((entry) => entry.move);
};

export const search = (
  position: Position,
  moves: readonly Move[],
  config: SearchConfig,
  rng: Rng,
  prior: readonly number[] = [],
): SearchResult => {
  const state: SearchState = {
    config,
    table: config.transposition ? createTable(18) : null,
    killers: new Int32Array((MAX_PLY + 2) * 2),
    history: new Int32Array(2 * 4096),
    path: new Int32Array(MAX_PLY + 2),
    prior: new Set(prior),
    nodes: 0,
    aborted: false,
  };
  state.path[0] = position.hash;
  let order = initialOrder(state, position, moves, rng);
  let completed: RootScore[] = [];
  let reached = 0;
  const first = config.iterative ? 1 : config.maxDepth;
  for (let depth = first; depth <= config.maxDepth; depth++) {
    const outcome = searchRoot(state, position, order, depth);
    if (!outcome.complete) {
      if (reached === 0 && outcome.scores.length > 0) completed = outcome.scores;
      break;
    }
    completed = outcome.scores;
    reached = depth;
    const top = Math.max(...completed.map((entry) => entry.score));
    if (Math.abs(top) > MATE_BOUND) break;
    const ranked = [...completed].sort((a, b) => b.score - a.score).map((entry) => entry.move);
    order = [...ranked, ...order.filter((move) => !ranked.includes(move))];
  }
  if (completed.length === 0) completed = order.slice(0, 1).map((move) => ({ move, score: 0 }));
  return { scores: completed, depth: reached, nodes: state.nodes, aborted: state.aborted };
};
