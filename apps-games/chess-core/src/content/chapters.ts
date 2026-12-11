import type { Chapter, ChapterId } from "./types";

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 1,
    name: "Checkmate in One",
    blurb: "Spot the finishing move: one move, one checkmate.",
    unlockStars: 0,
    backdrop: "backdrop-library",
  },
  {
    id: 2,
    name: "Forks and Pins",
    blurb: "Win material with forks, pins, skewers and discovered attacks.",
    unlockStars: 24,
    backdrop: "backdrop-library",
  },
  {
    id: 3,
    name: "Checkmate in Two",
    blurb: "Plan a forcing move, then deliver mate on the next.",
    unlockStars: 60,
    backdrop: "backdrop-tournament",
  },
  {
    id: 4,
    name: "Endgames",
    blurb: "Convert pawns, build bridges and save lost games with a stalemate trick.",
    unlockStars: 105,
    backdrop: "backdrop-tournament",
  },
];

export const PUZZLES_PER_CHAPTER = 15;
export const STARS_PER_PUZZLE = 3;
export const TOTAL_PUZZLES = CHAPTERS.length * PUZZLES_PER_CHAPTER;

export const getChapter = (id: ChapterId): Chapter => {
  const found = CHAPTERS.find((chapter) => chapter.id === id);
  if (!found) throw new RangeError(`unknown chapter ${id}`);
  return found;
};
