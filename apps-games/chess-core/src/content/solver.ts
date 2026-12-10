import { isCheck } from "../attacks";
import { legalMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import { insufficientMaterial } from "../status";
import {
  type Color,
  type Move,
  MoveFlag,
  PAWN,
  packMove,
  type Position,
  rankOf,
  WHITE,
} from "../types";
import { promotionBonus, settledBalance } from "./material";
import type { Objective } from "./types";

export class NodeCapError extends Error {}

export interface SolverContext {
  readonly objective: Objective;
  readonly solver: Color;
  readonly base: number;
  readonly cap: number;
  nodes: number;
  adjust: number;
  readonly memo: Map<number, boolean>[];
  readonly counts: Map<number, number>;
  readonly refuters: number[];
  readonly winners: number[];
}

export const createContext = (
  objective: Objective,
  solver: Color,
  base: number,
  cap: number,
  hashes: readonly number[],
  adjust = 0,
): SolverContext => {
  const counts = new Map<number, number>();
  for (const hash of hashes) counts.set(hash, (counts.get(hash) ?? 0) + 1);
  return {
    objective,
    solver,
    base,
    cap,
    nodes: 0,
    adjust,
    memo: [],
    counts,
    refuters: [],
    winners: [],
  };
};

export const tick = (context: SolverContext): void => {
  context.nodes++;
  if (context.nodes > context.cap) throw new NodeCapError("node cap reached");
};

const secondary = (position: Position): number => {
  let h = 0x9e3779b9 ^ position.castling ^ ((position.ep + 1) << 8) ^ (position.turn << 16);
  for (let square = 0; square < 64; square++) {
    h = Math.imul(h ^ (position.board[square] ?? 0), 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
};

const memoKey = (position: Position): number =>
  (position.hash >>> 0) * 2097152 + (secondary(position) & 0x1fffff);

export const isMated = (position: Position): boolean =>
  isCheck(position) && legalMoves(position).length === 0;

export const isStalemated = (position: Position): boolean =>
  !isCheck(position) && legalMoves(position).length === 0;

export const drawNow = (context: SolverContext, position: Position): boolean => {
  if ((context.counts.get(position.hash) ?? 0) >= 3) return true;
  if (position.halfmove >= 100) return true;
  if (insufficientMaterial(position)) return true;
  return isStalemated(position);
};

const promotionDistance = (position: Position, solver: Color): number => {
  let best = 99;
  const pawn = PAWN | (solver << 3);
  for (let square = 0; square < 64; square++) {
    if (position.board[square] !== pawn) continue;
    const rank = rankOf(square);
    let distance = solver === WHITE ? 7 - rank : rank;
    if (rank === (solver === WHITE ? 1 : 6)) distance--;
    if (distance < best) best = distance;
  }
  return best;
};

export const achievedByMove = (
  context: SolverContext,
  position: Position,
  move: Move,
): boolean => {
  const { objective } = context;
  switch (objective.type) {
    case "mate":
      return isMated(position);
    case "stalemate":
      return isStalemated(position);
    case "promote":
      return move.promotion !== 0 && !legalMoves(position).some((reply) => reply.to === move.to);
    case "draw":
      return drawNow(context, position);
    case "win-material": {
      const value = settledBalance(position, context.solver, () => tick(context), context.adjust);
      return value - context.base >= (objective.minGain ?? 0);
    }
  }
};

export const orderMoves = (position: Position, moves: Move[]): Move[] => {
  const score = (move: Move): number => {
    let value = 0;
    if (move.promotion) value += 50 + move.promotion;
    if (move.flags & MoveFlag.Capture) value += 20 + ((position.board[move.to] ?? 0) & 7);
    if (((position.board[move.from] ?? 0) & 7) === PAWN) value += 2;
    return value;
  };
  const keyed = moves.map((move, order) => ({ move, order, value: score(move) }));
  keyed.sort((a, b) => b.value - a.value || a.order - b.order);
  return keyed.map((entry) => entry.move);
};

const moveFirst = (moves: Move[], packed: number | undefined): Move[] => {
  if (packed === undefined) return moves;
  const index = moves.findIndex((move) => packMove(move) === packed);
  if (index <= 0) return moves;
  const [found] = moves.splice(index, 1);
  if (found) moves.unshift(found);
  return moves;
};

const bump = (context: SolverContext, hash: number, delta: number): void => {
  context.counts.set(hash, (context.counts.get(hash) ?? 0) + delta);
};

export const afterSolverMove = (
  context: SolverContext,
  position: Position,
  move: Move,
  left: number,
  ply: number,
): boolean => {
  if (achievedByMove(context, position, move)) return true;
  if (left <= 1 && context.objective.type !== "draw") return false;
  return opponentTurn(context, position, left - 1, ply + 1);
};

export const solverTurn = (
  context: SolverContext,
  position: Position,
  left: number,
  ply: number,
): boolean => {
  if (left <= 0) return false;
  if (context.objective.type === "promote" && promotionDistance(position, context.solver) > left) {
    return false;
  }
  const useMemo = context.objective.type !== "draw";
  const table = (context.memo[left] ??= new Map());
  const key = useMemo ? memoKey(position) : 0;
  if (useMemo) {
    const known = table.get(key);
    if (known !== undefined) return known;
  }
  const moves = moveFirst(orderMoves(position, legalMoves(position)), context.winners[ply]);
  let result = false;
  for (const move of moves) {
    tick(context);
    const bonus = promotionBonus(move, context.solver, context.solver);
    const undo = makeMove(position, move);
    bump(context, position.hash, 1);
    context.adjust += bonus;
    const ok = afterSolverMove(context, position, move, left, ply);
    context.adjust -= bonus;
    bump(context, position.hash, -1);
    unmakeMove(position, move, undo);
    if (ok) {
      context.winners[ply] = packMove(move);
      result = true;
      break;
    }
  }
  if (useMemo) table.set(key, result);
  return result;
};

export const opponentTurn = (
  context: SolverContext,
  position: Position,
  left: number,
  ply: number,
): boolean => {
  const draw = context.objective.type === "draw";
  if (left < 0) return false;
  const useMemo = !draw;
  const table = (context.memo[left] ??= new Map());
  const key = useMemo ? memoKey(position) : 0;
  if (useMemo) {
    const known = table.get(key);
    if (known !== undefined) return known;
  }
  const replies = moveFirst(orderMoves(position, legalMoves(position)), context.refuters[ply]);
  let result = replies.length > 0;
  for (const reply of replies) {
    tick(context);
    const bonus = promotionBonus(reply, position.turn, context.solver);
    const undo = makeMove(position, reply);
    bump(context, position.hash, 1);
    context.adjust += bonus;
    const ok =
      (draw && drawNow(context, position)) ||
      (left > 0 && solverTurn(context, position, left, ply + 1));
    context.adjust -= bonus;
    bump(context, position.hash, -1);
    unmakeMove(position, reply, undo);
    if (!ok) {
      context.refuters[ply] = packMove(reply);
      result = false;
      break;
    }
  }
  if (useMemo) table.set(key, result);
  return result;
};
