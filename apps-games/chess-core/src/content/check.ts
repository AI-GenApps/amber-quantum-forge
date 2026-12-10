import { legalMoves } from "../movegen";
import { makeMove } from "../position";
import { clonePosition, type Move, type Position, sameMove } from "../types";
import { coordinate } from "./coords";
import { achievedByMove, drawNow } from "./solver";
import { promotionBonus } from "./material";
import { chooseReply, contextFor, NODE_CAP, solves, step } from "./prove";
import type { Puzzle } from "./types";

const hashesWith = (progress: PuzzleProgress, position: Position): readonly number[] =>
  progress.hashes[progress.hashes.length - 1] === position.hash
    ? progress.hashes
    : [...progress.hashes, position.hash];

export interface PuzzleProgress {
  readonly movesPlayed: number;
  readonly hashes: readonly number[];
  readonly promoted: number;
}

export const START_PROGRESS: PuzzleProgress = { movesPlayed: 0, hashes: [], promoted: 0 };

export const advanceProgress = (
  puzzle: Puzzle,
  progress: PuzzleProgress,
  before: Position,
  move: Move,
): PuzzleProgress => {
  const work = clonePosition(before);
  const bonus = promotionBonus(move, before.turn, puzzle.side);
  makeMove(work, move);
  return {
    movesPlayed: progress.movesPlayed + (before.turn === puzzle.side ? 1 : 0),
    hashes: [...hashesWith(progress, before), work.hash],
    promoted: progress.promoted + bonus,
  };
};

export type CheckStatus = "illegal" | "wrong" | "accepted" | "solved";

export interface CheckResult {
  readonly status: CheckStatus;
  readonly alternate: boolean;
}

export interface ReplyResult {
  readonly move: Move | null;
  readonly solved: boolean;
}

export const checkPuzzleMove = (
  puzzle: Puzzle,
  position: Position,
  move: Move,
  progress: PuzzleProgress = START_PROGRESS,
): CheckResult => {
  const legal = legalMoves(position).find((candidate) => sameMove(candidate, move));
  if (!legal) return { status: "illegal", alternate: false };
  const left = puzzle.objective.n - progress.movesPlayed;
  const authored = puzzle.solution[progress.movesPlayed * 2];
  const alternate = authored !== undefined && coordinate(legal) !== authored;
  if (left <= 0) return { status: "wrong", alternate: false };
  const work = clonePosition(position);
  const context = contextFor(
    puzzle.objective,
    puzzle.side,
    puzzle.fen,
    hashesWith(progress, position),
    NODE_CAP,
    progress.promoted,
  );
  const back = step(context, work, legal);
  const achieved = achievedByMove(context, work, legal);
  back();
  if (achieved) return { status: "solved", alternate };
  const forced = solves(context, work, legal, left);
  return { status: forced ? "accepted" : "wrong", alternate: forced && alternate };
};

export const puzzleReply = (
  puzzle: Puzzle,
  position: Position,
  progress: PuzzleProgress = START_PROGRESS,
): ReplyResult => {
  const left = puzzle.objective.n - progress.movesPlayed;
  const work = clonePosition(position);
  const context = contextFor(
    puzzle.objective,
    puzzle.side,
    puzzle.fen,
    hashesWith(progress, position),
    NODE_CAP,
    progress.promoted,
  );
  const chosen = chooseReply(context, work, Math.max(left, 0));
  if (chosen === null) return { move: null, solved: false };
  step(context, work, chosen.move);
  const solved = puzzle.objective.type === "draw" && drawNow(context, work);
  return { move: chosen.move, solved };
};
