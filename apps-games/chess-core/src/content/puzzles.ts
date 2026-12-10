import { PUZZLES_1 } from "./puzzles-1";
import { PUZZLES_2 } from "./puzzles-2";
import { PUZZLES_3 } from "./puzzles-3";
import { PUZZLES_4 } from "./puzzles-4";
import type { ChapterId, Puzzle } from "./types";

export const PUZZLES: readonly Puzzle[] = [...PUZZLES_1, ...PUZZLES_2, ...PUZZLES_3, ...PUZZLES_4];

export const getPuzzle = (id: string): Puzzle | undefined =>
  PUZZLES.find((puzzle) => puzzle.id === id);

export const chapterPuzzles = (chapter: ChapterId): readonly Puzzle[] =>
  PUZZLES.filter((puzzle) => puzzle.chapter === chapter);
