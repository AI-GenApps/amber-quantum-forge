import { describe, expect, it } from "vitest";
import {
  advanceProgress,
  checkPuzzleMove,
  type PuzzleProgress,
  puzzleReply,
  START_PROGRESS,
} from "../src/content/check";
import { coordinate, moveFromCoordinate } from "../src/content/coords";
import { loadPosition } from "../src/content/prove";
import { PUZZLES } from "../src/content/puzzles";
import type { Puzzle } from "../src/content/types";
import { promoteIn } from "../src/content/types";
import { verifyPuzzle } from "../src/content/verify";
import { legalMoves } from "../src/movegen";
import { makeMove } from "../src/position";
import type { Move, Position } from "../src/types";
import { createMove, sameMove, WHITE } from "../src/types";

const playthrough = (
  puzzle: Puzzle,
  firstOverride?: string,
): { solved: boolean; replies: string[] } => {
  const position = loadPosition(puzzle.fen);
  let progress: PuzzleProgress = START_PROGRESS;
  const replies: string[] = [];
  let move = moveFromCoordinate(position, firstOverride ?? puzzle.solution[0] ?? "");
  for (let guard = 0; guard < 12 && move !== null; guard++) {
    const verdict = checkPuzzleMove(puzzle, position, move, progress);
    if (verdict.status === "solved") return { solved: true, replies };
    if (verdict.status !== "accepted") return { solved: false, replies };
    progress = advanceProgress(puzzle, progress, position, move);
    makeMove(position, move);
    const reply = puzzleReply(puzzle, position, progress);
    if (reply.move === null) return { solved: false, replies };
    replies.push(coordinate(reply.move));
    progress = advanceProgress(puzzle, progress, position, reply.move);
    makeMove(position, reply.move);
    if (reply.solved) return { solved: true, replies };
    move = firstAcceptable(puzzle, position, progress);
  }
  return { solved: false, replies };
};

const firstAcceptable = (
  puzzle: Puzzle,
  position: Position,
  progress: PuzzleProgress,
): Move | null =>
  legalMoves(position).find(
    (candidate) => checkPuzzleMove(puzzle, position, candidate, progress).status !== "wrong",
  ) ?? null;

describe("checkPuzzleMove", () => {
  it.each(
    PUZZLES.map((puzzle) => [puzzle.id, puzzle] as const),
  )("%s accepts the authored move and rejects a losing one", (_id, puzzle) => {
    const position = loadPosition(puzzle.fen);
    const authored = moveFromCoordinate(position, puzzle.solution[0] ?? "");
    expect(authored).not.toBeNull();
    if (!authored) return;
    const verdict = checkPuzzleMove(puzzle, position, authored);
    expect(["accepted", "solved"]).toContain(verdict.status);
    expect(verdict.alternate).toBe(false);
    const forced = new Set([puzzle.solution[0], ...(puzzle.alternates ?? [])]);
    const losing = legalMoves(position).filter((move) => !forced.has(coordinate(move)));
    expect(losing.length).toBeGreaterThan(0);
    for (const move of losing.slice(0, 12)) {
      expect(checkPuzzleMove(puzzle, position, move).status).toBe("wrong");
    }
  });

  it("accepts every listed alternate and flags it as an alternate", () => {
    const fen = "8/P7/8/8/8/8/8/k6K w - - 0 1";
    const puzzle: Puzzle = {
      id: "t-01",
      chapter: 4,
      index: 1,
      title: "Test",
      theme: "Test",
      band: 1,
      fen,
      side: WHITE,
      objective: promoteIn(1),
      solution: ["a7a8q"],
      alternates: ["a7a8r", "a7a8b", "a7a8n"],
    };
    expect(verifyPuzzle(puzzle).problems).toEqual([]);
    const position = loadPosition(fen);
    const main = moveFromCoordinate(position, "a7a8q");
    expect(main && checkPuzzleMove(puzzle, position, main).alternate).toBe(false);
    for (const text of puzzle.alternates ?? []) {
      const move = moveFromCoordinate(position, text);
      expect(move).not.toBeNull();
      if (!move) continue;
      const verdict = checkPuzzleMove(puzzle, position, move);
      expect(["accepted", "solved"]).toContain(verdict.status);
      expect(verdict.alternate).toBe(true);
    }
    const lacking = { ...puzzle, alternates: [] };
    expect(verifyPuzzle(lacking).problems.length).toBeGreaterThan(0);
  });

  it("never accepts an illegal move", () => {
    for (const puzzle of PUZZLES) {
      const position = loadPosition(puzzle.fen);
      const legal = legalMoves(position);
      for (let from = 0; from < 64; from += 3) {
        for (let to = 0; to < 64; to += 5) {
          const candidate = createMove(from, to);
          if (legal.some((move) => sameMove(move, candidate))) continue;
          expect(checkPuzzleMove(puzzle, position, candidate).status).toBe("illegal");
        }
      }
    }
  });

  it("rejects a move once the solver has used the whole horizon", () => {
    const puzzle = PUZZLES[0] as Puzzle;
    const position = loadPosition(puzzle.fen);
    const move = moveFromCoordinate(position, puzzle.solution[0] ?? "");
    if (!move) throw new Error("no move");
    const spent = { ...START_PROGRESS, movesPlayed: puzzle.objective.n };
    expect(checkPuzzleMove(puzzle, position, move, spent).status).toBe("wrong");
  });
});

describe("puzzleReply", () => {
  it("is deterministic and always legal", () => {
    for (const puzzle of PUZZLES) {
      const position = loadPosition(puzzle.fen);
      const first = moveFromCoordinate(position, puzzle.solution[0] ?? "");
      if (!first) throw new Error(puzzle.id);
      const progress = advanceProgress(puzzle, START_PROGRESS, position, first);
      makeMove(position, first);
      const a = puzzleReply(puzzle, position, progress);
      const b = puzzleReply(puzzle, position, progress);
      expect(b).toEqual(a);
      if (a.move)
        expect(legalMoves(position).some((move) => sameMove(move, a.move as never))).toBe(true);
    }
  });

  it("picks the defence that delays the objective longest", () => {
    for (const puzzle of PUZZLES.filter(
      (entry) => entry.objective.n >= 2 && entry.objective.type === "mate",
    )) {
      const position = loadPosition(puzzle.fen);
      const first = moveFromCoordinate(position, puzzle.solution[0] ?? "");
      if (!first) throw new Error(puzzle.id);
      const progress = advanceProgress(puzzle, START_PROGRESS, position, first);
      makeMove(position, first);
      const reply = puzzleReply(puzzle, position, progress);
      expect(reply.move).not.toBeNull();
      expect(coordinate(reply.move as never)).toBe(puzzle.solution[1]);
    }
  });
});

describe("automated playthrough", () => {
  it.each(
    PUZZLES.map((puzzle) => [puzzle.id, puzzle] as const),
  )("%s is solved end to end", (_id, puzzle) => {
    expect(playthrough(puzzle).solved).toBe(true);
  });

  it("solves from every alternate first move as well", () => {
    for (const puzzle of PUZZLES) {
      for (const alternate of puzzle.alternates ?? []) {
        expect({ id: puzzle.id, alternate, solved: playthrough(puzzle, alternate).solved }).toEqual(
          {
            id: puzzle.id,
            alternate,
            solved: true,
          },
        );
      }
    }
  });
});
