import { isCheck } from "../attacks";
import { parseFen } from "../fen";
import { legalMoves } from "../movegen";
import { gameStatus } from "../status";
import { clonePosition, WHITE } from "../types";
import { coordinate, moveFromCoordinate } from "./coords";
import { balance } from "./material";
import { achievedByMove, drawNow } from "./solver";
import { contextFor, type Proof, proveObjective, solves, step } from "./prove";
import type { Puzzle } from "./types";

export interface Verification {
  readonly id: string;
  readonly problems: readonly string[];
  readonly proof: Proof | null;
}

const checkSolution = (puzzle: Puzzle, problems: string[]): void => {
  const parsed = parseFen(puzzle.fen);
  if (!parsed.ok) return;
  const position = clonePosition(parsed.position);
  const context = contextFor(puzzle.objective, puzzle.side, puzzle.fen, [position.hash]);
  const total = puzzle.objective.n;
  let solved = false;
  puzzle.solution.forEach((text, index) => {
    const move = moveFromCoordinate(position, text);
    if (move === null) {
      problems.push(`solution move ${index + 1} (${text}) is not legal`);
      return;
    }
    if (index % 2 === 0) {
      const left = total - index / 2;
      if (left <= 0 || !solves(context, position, move, left)) {
        problems.push(`solution move ${index + 1} (${text}) does not keep the objective forced`);
      }
    }
    step(context, position, move);
    if (index % 2 === 0 && achievedByMove(context, position, move)) solved = true;
    if (index % 2 === 1 && puzzle.objective.type === "draw" && drawNow(context, position)) {
      solved = true;
    }
  });
  if (!solved) problems.push("solution does not reach the objective");
};

export const verifyPuzzle = (puzzle: Puzzle): Verification => {
  const problems: string[] = [];
  const parsed = parseFen(puzzle.fen);
  if (!parsed.ok) return { id: puzzle.id, problems: [`illegal FEN: ${parsed.error.message}`], proof: null };
  const position = parsed.position;
  if (puzzle.fen.split(" ")[2] !== "-") problems.push("castling rights must be -");
  if (position.turn !== puzzle.side) problems.push("side to move does not match side");
  if (puzzle.side !== WHITE && puzzle.side !== 1) problems.push("bad side");
  const status = gameStatus(position);
  if (status.kind !== "playing" && status.kind !== "check") problems.push(`terminal start: ${status.kind}`);
  if (isCheck(position) && legalMoves(position).length === 0) problems.push("start is checkmate");
  const saving = puzzle.objective.type === "draw" || puzzle.objective.type === "stalemate";
  if (saving && balance(position.board, puzzle.side) > 0) {
    problems.push("the side that must draw is ahead in material");
  }
  const proof = proveObjective(puzzle);
  if (!proof.proven) problems.push(proof.capped ? "node cap reached" : "objective is not forced");
  if (proof.proven) {
    checkSolution(puzzle, problems);
    const forced = proof.forcedFirstMoves.map(coordinate);
    const first = puzzle.solution[0];
    if (first === undefined || !forced.includes(first)) {
      problems.push("authored first move is not forced");
    }
    const others = forced.filter((move) => move !== first).sort();
    const alternates = [...(puzzle.alternates ?? [])].sort();
    if (JSON.stringify(others) !== JSON.stringify(alternates)) {
      problems.push(`alternates ${alternates.join(",")} differ from forced ${others.join(",")}`);
    }
    if (puzzle.objective.type === "mate" && forced.length !== 1) {
      problems.push(`mate puzzle has ${forced.length} first moves`);
    }
  }
  return { id: puzzle.id, problems, proof };
};
