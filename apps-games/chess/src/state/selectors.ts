import {
  archiveDates,
  archiveSolved,
  CHAPTERS,
  type Chapter,
  type ChapterId,
  type Cosmetic,
  chapterPuzzles,
  chapterSolved,
  chapterStars,
  chapterUnlocked,
  type DailyResult,
  dailiesSolved,
  dailyPuzzle,
  displayStreak,
  formatDate,
  freezeAvailable,
  kFactor,
  type LocalDate,
  MAX_STARS,
  MEDALLIONS,
  nextMedallion,
  nextUnlock,
  PUZZLES_PER_CHAPTER,
  type Puzzle,
  type PuzzleResult,
  type PuzzleVariant,
  STARS_PER_PUZZLE,
  totalStars,
} from "@web-games/chess-core";
import { BOARD_THEMES, PIECE_SETS } from "../board/cosmetics";
import type { ChessSave } from "../save/types";

export const selectTotalStars = (save: ChessSave): number => totalStars(save.puzzles);

export interface ChapterView {
  readonly chapter: Chapter;
  readonly unlocked: boolean;
  readonly stars: number;
  readonly maxStars: number;
  readonly solved: number;
  readonly total: number;
  readonly missingStars: number;
}

export const selectChapters = (save: ChessSave): ChapterView[] => {
  const total = totalStars(save.puzzles);
  return CHAPTERS.map((chapter) => ({
    chapter,
    unlocked: chapterUnlocked(chapter.id, total),
    stars: chapterStars(save.puzzles, chapter.id),
    maxStars: PUZZLES_PER_CHAPTER * STARS_PER_PUZZLE,
    solved: chapterSolved(save.puzzles, chapter.id),
    total: PUZZLES_PER_CHAPTER,
    missingStars: Math.max(0, chapter.unlockStars - total),
  }));
};

export interface PuzzleView {
  readonly puzzle: Puzzle;
  readonly stars: number;
  readonly bestSeconds: number | null;
  readonly attempts: number;
}

export const selectChapterPuzzles = (save: ChessSave, chapter: ChapterId): PuzzleView[] =>
  chapterPuzzles(chapter).map((puzzle) => {
    const result: PuzzleResult | undefined = save.puzzles[puzzle.id];
    return {
      puzzle,
      stars: result?.stars ?? 0,
      bestSeconds: result?.bestSeconds ?? null,
      attempts: result?.attempts ?? 0,
    };
  });

export const selectNextUnlock = (save: ChessSave) => nextUnlock(totalStars(save.puzzles));

export interface CosmeticView extends Cosmetic {
  readonly unlocked: boolean;
  readonly selected: boolean;
}

export const selectCosmetics = (
  save: ChessSave,
): { readonly boards: CosmeticView[]; readonly pieces: CosmeticView[] } => ({
  boards: BOARD_THEMES.map((theme) => ({
    ...theme,
    unlocked: save.unlocked.boards.includes(theme.id),
    selected: save.settings.boardTheme === theme.id,
  })),
  pieces: PIECE_SETS.map((set) => ({
    ...set,
    unlocked: save.unlocked.pieces.includes(set.id),
    selected: save.settings.pieceSet === set.id,
  })),
});

export interface RatingView {
  readonly rating: number;
  readonly peak: number;
  readonly ratedGames: number;
  readonly k: number;
}

export const selectRating = (save: ChessSave): RatingView => ({
  rating: save.rating.rating,
  peak: save.rating.peak,
  ratedGames: save.rating.ratedGames,
  k: kFactor(save.rating.ratedGames),
});

export interface MedallionView {
  readonly days: number;
  readonly piece: string;
  readonly earned: boolean;
}

export interface DailyView {
  readonly date: LocalDate;
  readonly key: string;
  readonly variant: PuzzleVariant;
  readonly solved: boolean;
  readonly result: DailyResult | null;
  readonly streak: number;
  readonly longest: number;
  readonly freezeAvailable: boolean;
  readonly medallions: MedallionView[];
  readonly nextMedallion: number | null;
}

export const selectMedallions = (save: ChessSave): MedallionView[] =>
  MEDALLIONS.map((medallion) => ({
    ...medallion,
    earned: save.daily.streak.medallions.includes(medallion.days),
  }));

export const selectDaily = (save: ChessSave, today: LocalDate): DailyView => {
  const key = formatDate(today);
  const result = save.daily.results[key] ?? null;
  const { streak } = save.daily;
  return {
    date: today,
    key,
    variant: dailyPuzzle(today),
    solved: result !== null,
    result,
    streak: displayStreak(streak, today),
    longest: streak.longest,
    freezeAvailable: freezeAvailable(streak, today),
    medallions: selectMedallions(save),
    nextMedallion: nextMedallion(streak),
  };
};

export interface ArchiveEntry {
  readonly date: LocalDate;
  readonly key: string;
  readonly result: DailyResult | null;
}

export const selectArchive = (save: ChessSave, today: LocalDate): ArchiveEntry[] =>
  archiveDates(today).map((date) => {
    const key = formatDate(date);
    return { date, key, result: save.daily.results[key] ?? null };
  });

export interface ChapterStat {
  readonly id: ChapterId;
  readonly name: string;
  readonly solved: number;
  readonly stars: number;
}

export interface StatisticsView {
  readonly rating: RatingView;
  readonly byOpponent: ChessSave["stats"]["byOpponent"];
  readonly passGames: number;
  readonly longestGame: number;
  readonly fastestWin: number | null;
  readonly chapters: ChapterStat[];
  readonly totalStars: number;
  readonly maxStars: number;
  readonly dailiesSolved: number;
  readonly archiveSolved: number;
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly medallions: MedallionView[];
  readonly bestTimes: Readonly<Record<string, number>>;
}

export const selectStatistics = (save: ChessSave, today: LocalDate): StatisticsView => {
  const bestTimes: Record<string, number> = {};
  for (const [id, result] of Object.entries(save.puzzles)) {
    if (result.bestSeconds !== null) bestTimes[id] = result.bestSeconds;
  }
  return {
    rating: selectRating(save),
    byOpponent: save.stats.byOpponent,
    passGames: save.stats.passGames,
    longestGame: save.stats.longestGame,
    fastestWin: save.stats.fastestWin,
    chapters: CHAPTERS.map((chapter) => ({
      id: chapter.id,
      name: chapter.name,
      solved: chapterSolved(save.puzzles, chapter.id),
      stars: chapterStars(save.puzzles, chapter.id),
    })),
    totalStars: totalStars(save.puzzles),
    maxStars: MAX_STARS,
    dailiesSolved: dailiesSolved(save.daily.results),
    archiveSolved: archiveSolved(save.daily.results),
    currentStreak: displayStreak(save.daily.streak, today),
    longestStreak: save.daily.streak.longest,
    medallions: selectMedallions(save),
    bestTimes,
  };
};

export const selectHistory = (save: ChessSave) => save.history;
