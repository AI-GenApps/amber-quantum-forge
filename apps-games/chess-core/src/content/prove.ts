import { parseFen } from "../fen";
import { legalMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import type { Color, Move, Position } from "../types";
import { coordinate } from "./coords";
import { balance, promotionBonus } from "./material";
import {
  achievedByMove,
  afterSolverMove,
  createContext,
  drawNow,
  NodeCapError,
  type SolverContext,
  solverTurn,
  tick,
} from "./solver";
import type { Objective, Puzzle } from "./types";

export const NODE_CAP = 5_000_000;

export interface Proof {
  readonly proven: boolean;
  readonly capped: boolean;
  readonly forcedFirstMoves: readonly Move[];
  readonly line: readonly Move[];
  readonly nodes: number;
}

export const loadPosition = (fen: string): Position => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new RangeError(`invalid puzzle FEN ${fen}: ${parsed.error.message}`);
  return parsed.position;
};

export const contextFor = (
  objective: Objective,
  solver: Color,
  startFen: string,
  hashes: readonly number[],
  cap = NODE_CAP,
  adjust = 0,
): SolverContext => {
  const base = balance(loadPosition(startFen).board, solver);
  return createContext(objective, solver, base, cap, hashes, adjust);
};

export const step = (context: SolverContext, position: Position, move: Move): (() => void) => {
  const bonus = promotionBonus(move, position.turn, context.solver);
  const undo = makeMove(position, move);
  context.counts.set(position.hash, (context.counts.get(position.hash) ?? 0) + 1);
  context.adjust += bonus;
  return () => {
    context.adjust -= bonus;
    context.counts.set(position.hash, (context.counts.get(position.hash) ?? 1) - 1);
    unmakeMove(position, move, undo);
  };
};

export const solves = (
  context: SolverContext,
  position: Position,
  move: Move,
  left: number,
): boolean => {
  tick(context);
  const back = step(context, position, move);
  try {
    return afterSolverMove(context, position, move, left, 0);
  } finally {
    back();
  }
};

export const delayAfter = (context: SolverContext, position: Position, left: number): number => {
  for (let k = 1; k <= left; k++) if (solverTurn(context, position, k, 0)) return k;
  return left + 1;
};

export const chooseReply = (
  context: SolverContext,
  position: Position,
  left: number,
): { readonly move: Move; readonly delay: number } | null => {
  let best: { move: Move; delay: number } | null = null;
  for (const reply of legalMoves(position)) {
    const back = step(context, position, reply);
    const delay =
      context.objective.type === "draw" && drawNow(context, position)
        ? 0
        : delayAfter(context, position, left);
    back();
    if (best === null || delay > best.delay) best = { move: reply, delay };
  }
  return best;
};

export const chooseSolverMove = (
  context: SolverContext,
  position: Position,
  left: number,
): Move | null => {
  const moves = legalMoves(position);
  for (let k = 1; k <= left; k++) {
    for (const move of moves) if (solves(context, position, move, k)) return move;
  }
  return null;
};

const buildLine = (
  context: SolverContext,
  start: Position,
  first: Move,
  total: number,
): Move[] => {
  const position = start;
  const line: Move[] = [];
  const draw = context.objective.type === "draw";
  let left = total;
  let move: Move | null = first;
  while (move !== null) {
    line.push(move);
    step(context, position, move);
    left--;
    if (achievedByMove(context, position, move)) break;
    if (left <= 0 && !draw) break;
    const reply = chooseReply(context, position, left);
    if (reply === null) break;
    line.push(reply.move);
    step(context, position, reply.move);
    if (draw && drawNow(context, position)) break;
    if (left <= 0) break;
    move = chooseSolverMove(context, position, left);
  }
  return line;
};

export const proveObjective = (puzzle: Puzzle, cap = NODE_CAP): Proof => {
  const position = loadPosition(puzzle.fen);
  const context = contextFor(puzzle.objective, puzzle.side, puzzle.fen, [position.hash], cap);
  const forced: Move[] = [];
  let capped = false;
  try {
    for (const move of legalMoves(position)) {
      if (solves(context, position, move, puzzle.objective.n)) forced.push(move);
    }
  } catch (error) {
    if (!(error instanceof NodeCapError)) throw error;
    capped = true;
  }
  if (capped || forced.length === 0) {
    return { proven: false, capped, forcedFirstMoves: forced, line: [], nodes: context.nodes };
  }
  const authored = puzzle.solution[0];
  const first =
    forced.find((move) => coordinate(move) === authored) ?? (forced[0] as Move);
  let line: Move[] = [];
  try {
    line = buildLine(context, loadPosition(puzzle.fen), first, puzzle.objective.n);
  } catch (error) {
    if (!(error instanceof NodeCapError)) throw error;
    capped = true;
  }
  return {
    proven: !capped,
    capped,
    forcedFirstMoves: forced,
    line,
    nodes: context.nodes,
  };
};
