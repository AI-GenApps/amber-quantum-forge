import { CHAPTERS } from "../content/chapters";
import { PUZZLES } from "../content/puzzles";
import type { ChapterId } from "../content/types";
import {
  BOARD_THEMES,
  CHAPTER_UNLOCK_STARS,
  type Cosmetic,
  MAX_STARS,
  PIECE_SETS,
} from "../economy";

export type StarCount = 0 | 1 | 2 | 3;

export interface StarResult {
  readonly stars: number;
}

export type StarResults = Readonly<Record<string, StarResult>>;

export const SHOW_SOLUTION_HINTS = 2;

export const starsFor = (hints: number, shownSolution = false): 1 | 2 | 3 => {
  if (shownSolution || hints >= SHOW_SOLUTION_HINTS) return 1;
  return hints <= 0 ? 3 : 2;
};

const clampStars = (value: number): StarCount => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.floor(value))) as StarCount;
};

export const bestStars = (a: number, b: number): StarCount => clampStars(Math.max(a, b));

export const puzzleStars = (results: StarResults, id: string): StarCount =>
  clampStars(results[id]?.stars ?? 0);

export const totalStars = (results: StarResults): number => {
  let total = 0;
  for (const puzzle of PUZZLES) total += puzzleStars(results, puzzle.id);
  return Math.min(total, MAX_STARS);
};

export const chapterStars = (results: StarResults, chapter: ChapterId): number => {
  let total = 0;
  for (const puzzle of PUZZLES) {
    if (puzzle.chapter === chapter) total += puzzleStars(results, puzzle.id);
  }
  return total;
};

export const chapterSolved = (results: StarResults, chapter: ChapterId): number =>
  PUZZLES.filter((puzzle) => puzzle.chapter === chapter && puzzleStars(results, puzzle.id) > 0)
    .length;

export const chapterUnlocked = (chapter: ChapterId, total: number): boolean =>
  total >= CHAPTER_UNLOCK_STARS[chapter];

export const unlockedChapters = (total: number): ChapterId[] =>
  CHAPTERS.filter((chapter) => chapterUnlocked(chapter.id, total)).map((chapter) => chapter.id);

export interface UnlockedThemes {
  readonly boards: readonly Cosmetic[];
  readonly pieces: readonly Cosmetic[];
}

export const unlockedThemes = (total: number): UnlockedThemes => ({
  boards: BOARD_THEMES.filter((theme) => total >= theme.stars),
  pieces: PIECE_SETS.filter((set) => total >= set.stars),
});

export type UnlockKind = "chapter" | "board" | "pieces";

export interface Unlock {
  readonly kind: UnlockKind;
  readonly id: string;
  readonly name: string;
  readonly stars: number;
}

export const ALL_UNLOCKS: readonly Unlock[] = [
  ...CHAPTERS.map((chapter) => ({
    kind: "chapter" as const,
    id: String(chapter.id),
    name: chapter.name,
    stars: CHAPTER_UNLOCK_STARS[chapter.id],
  })),
  ...BOARD_THEMES.map((theme) => ({ kind: "board" as const, ...theme })),
  ...PIECE_SETS.map((set) => ({ kind: "pieces" as const, ...set })),
]
  .filter((unlock) => unlock.stars > 0)
  .sort((a, b) => a.stars - b.stars);

export interface NextUnlock extends Unlock {
  readonly remaining: number;
}

export const nextUnlock = (total: number): NextUnlock | null => {
  const next = ALL_UNLOCKS.find((unlock) => unlock.stars > total);
  return next ? { ...next, remaining: next.stars - total } : null;
};

export const unlocksReached = (total: number): Unlock[] =>
  ALL_UNLOCKS.filter((unlock) => unlock.stars <= total);
