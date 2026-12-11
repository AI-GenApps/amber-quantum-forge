import {
  advanceProgress,
  checkPuzzleMove,
  createGame,
  type Move,
  moveFromCoordinate,
  type Position,
  type Puzzle,
  type PuzzleAttempt,
  type PuzzleProgress,
  puzzleReply,
  START_PROGRESS,
} from "@web-games/chess-core";
import { createPuzzleSession } from "../../src/puzzles/puzzle-session";

export const SECONDS_PER_PUZZLE = 20;

export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export interface SolveOptions {
  readonly hints?: number;
  readonly showSolution?: boolean;
}

const acceptable = (
  puzzle: Puzzle,
  position: Position,
  moves: readonly Move[],
  progress: PuzzleProgress,
): Move | null => {
  const authored = puzzle.solution[progress.movesPlayed * 2];
  const wanted = authored === undefined ? null : moveFromCoordinate(position, authored);
  const verdicts = wanted === null ? moves : [wanted, ...moves];
  for (const move of verdicts) {
    const status = checkPuzzleMove(puzzle, position, move, progress).status;
    if (status === "accepted" || status === "solved") return move;
  }
  return null;
};

export const solvePuzzle = async (
  puzzle: Puzzle,
  options: SolveOptions = {},
): Promise<PuzzleAttempt> => {
  let attempt: PuzzleAttempt | null = null;
  let clock = 0;
  const session = createPuzzleSession(puzzle, {
    announce: () => undefined,
    emit: () => undefined,
    wait: async () => undefined,
    replyDelayMs: 0,
    stepMs: 0,
    nowMs: () => {
      clock += SECONDS_PER_PUZZLE * 1000;
      return clock;
    },
    onSolved: (done) => {
      attempt = done;
    },
  });
  if (options.showSolution === true) {
    await session.showSolution();
    await settle();
  } else {
    for (let i = 0; i < (options.hints ?? 0); i += 1) session.hint();
    const shadow = createGame(puzzle.fen);
    let progress: PuzzleProgress = START_PROGRESS;
    for (let guard = 0; guard < 12 && session.view.get().status === "playing"; guard += 1) {
      const position = shadow.position();
      const move = acceptable(puzzle, position, shadow.legalMoves(), progress);
      if (move === null) throw new Error(`${puzzle.id}: no accepted move at ${shadow.fen()}`);
      progress = advanceProgress(puzzle, progress, position, move);
      shadow.play(move);
      if (!session.play(move)) throw new Error(`${puzzle.id}: a move was refused`);
      await settle();
      if (session.view.get().status === "solved") break;
      const reply = puzzleReply(puzzle, shadow.position(), progress);
      if (reply.move === null) break;
      progress = advanceProgress(puzzle, progress, shadow.position(), reply.move);
      shadow.play(reply.move);
    }
  }
  session.dispose();
  if (attempt === null) throw new Error(`${puzzle.id}: not solved`);
  return attempt;
};
