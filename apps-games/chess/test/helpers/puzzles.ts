import {
  checkPuzzleMove,
  createGame,
  type Move,
  moveFromCoordinate,
  PUZZLES,
  type Puzzle,
  START_PROGRESS,
  squareName,
} from "@web-games/chess-core";
import { readUnlocked } from "../../src/save/sections";
import type { ChessSave } from "../../src/save/types";
import { tapMove } from "./board";
import { byText, click, flush } from "./env";

const PROMOTION: Record<string, string> = { q: "queen", r: "rook", b: "bishop", n: "knight" };

export const playCoordinate = async (root: ParentNode, text: string): Promise<void> => {
  await tapMove(root, text.slice(0, 2), text.slice(2, 4));
  const promo = text.slice(4, 5);
  if (promo !== "" && document.querySelector(".ch-promo") !== null) {
    await click(byText(document, ".ch-promo-btn", PROMOTION[promo] ?? "queen"));
  }
};

export const solveBySolution = async (root: ParentNode, puzzle: Puzzle): Promise<void> => {
  for (let index = 0; index < puzzle.solution.length; index += 2) {
    const text = puzzle.solution[index];
    if (text === undefined) break;
    await playCoordinate(root, text);
    await flush(6);
  }
};

export const wrongMoveFor = (puzzle: Puzzle): Move | null => {
  const game = createGame(puzzle.fen);
  for (const move of game.legalMoves()) {
    if (checkPuzzleMove(puzzle, game.position(), move, START_PROGRESS).status === "wrong") {
      return move;
    }
  }
  return null;
};

export const moveText = (move: Move): [string, string] => [
  squareName(move.from),
  squareName(move.to),
];

export const withStars =
  (count: number) =>
  (base: ChessSave): ChessSave => {
    const puzzles: Record<string, ChessSave["puzzles"][string]> = {};
    let left = count;
    for (const puzzle of PUZZLES) {
      if (left <= 0) break;
      const stars = Math.min(3, left) as 1 | 2 | 3;
      puzzles[puzzle.id] = { stars, bestSeconds: null, attempts: 1, wrongMoves: 0 };
      left -= stars;
    }
    return { ...base, puzzles, unlocked: readUnlocked(base.unlocked, count) };
  };

export const solved = (root: ParentNode): boolean => root.querySelector("[data-solved]") !== null;

export { moveFromCoordinate };
