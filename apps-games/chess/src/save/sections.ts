import {
  CHAPTERS,
  type DailyKind,
  type DailyResult,
  type DailyResults,
  type DifficultyRecord,
  emptyGameStats,
  emptyStreak,
  type GameStats,
  getPuzzle,
  initialRating,
  MEDALLIONS,
  type OpponentRecords,
  PERSONA_IDS,
  type PuzzleResult,
  type PuzzleResults,
  parseDate,
  RATING_FLOOR,
  type RatingState,
  type StarCount,
  type StreakState,
  unlocksReached,
} from "@web-games/chess-core";
import { BOARD_THEMES, FREE_BOARD_THEMES, FREE_PIECE_SETS, PIECE_SETS } from "../board/cosmetics";
import {
  asObject,
  readInt,
  readIntList,
  readOneOf,
  readPositive,
  readStringList,
  unionSorted,
} from "./fields";
import type { Unlocked } from "./types";

const MAX_RATING = 4000;

export const readRating = (value: unknown): RatingState => {
  const input = asObject(value);
  const fresh = initialRating();
  const rating = readInt(input.rating, fresh.rating, RATING_FLOOR, MAX_RATING);
  return {
    rating,
    ratedGames: readInt(input.ratedGames, 0),
    peak: Math.max(readInt(input.peak, rating, RATING_FLOOR, MAX_RATING), rating),
  };
};

const readRecord = (value: unknown): DifficultyRecord => {
  const input = asObject(value);
  return {
    wins: readInt(input.wins, 0),
    draws: readInt(input.draws, 0),
    losses: readInt(input.losses, 0),
  };
};

export const readStats = (value: unknown): GameStats => {
  const input = asObject(value);
  const by = asObject(input.byOpponent);
  const fresh = emptyGameStats();
  const byOpponent = { ...fresh.byOpponent } as {
    -readonly [K in keyof OpponentRecords]: DifficultyRecord;
  };
  for (const id of PERSONA_IDS) byOpponent[id] = readRecord(by[id]);
  const fastest = readInt(input.fastestWin, 0, 1);
  return {
    byOpponent,
    passGames: readInt(input.passGames, 0),
    longestGame: readInt(input.longestGame, 0),
    fastestWin: fastest > 0 ? fastest : null,
  };
};

export const readPuzzles = (value: unknown): PuzzleResults => {
  const out: Record<string, PuzzleResult> = {};
  for (const [id, raw] of Object.entries(asObject(value))) {
    if (!getPuzzle(id)) continue;
    const item = asObject(raw);
    out[id] = {
      stars: readInt(item.stars, 0, 0, 3) as StarCount,
      bestSeconds: readPositive(item.bestSeconds),
      attempts: readInt(item.attempts, 0),
      wrongMoves: readInt(item.wrongMoves, 0),
    };
  }
  return out;
};

const KINDS: readonly DailyKind[] = ["daily", "archive"];

export const readDailyResults = (value: unknown): DailyResults => {
  const out: Record<string, DailyResult> = {};
  for (const [key, raw] of Object.entries(asObject(value))) {
    if (parseDate(key) === null) continue;
    const item = asObject(raw);
    const stars = readInt(item.stars, 0, 1, 3);
    if (stars === 0) continue;
    out[key] = {
      stars: stars as StarCount,
      seconds: readPositive(item.seconds) ?? 0,
      kind: readOneOf(item.kind, KINDS, "daily"),
    };
  }
  return out;
};

const MEDALLION_DAYS = MEDALLIONS.map((medallion) => medallion.days);

export const readStreak = (value: unknown): StreakState => {
  const input = asObject(value);
  const lastDay =
    typeof input.lastDay === "string" && parseDate(input.lastDay) !== null ? input.lastDay : null;
  const current = lastDay === null ? 0 : readInt(input.current, 0);
  const longest = Math.max(readInt(input.longest, 0), current);
  const week = input.freezeWeek;
  return {
    ...emptyStreak(),
    current,
    longest,
    lastDay,
    freezes: readInt(input.freezes, 0, 0, 1),
    freezeWeek: typeof week === "number" && Number.isInteger(week) ? week : null,
    medallions: unionSorted(
      readIntList(input.medallions, MEDALLION_DAYS),
      MEDALLION_DAYS.filter((days) => days <= longest),
    ),
  };
};

export const readUnlocked = (value: unknown, stars: number): Unlocked => {
  const input = asObject(value);
  const reached = unlocksReached(stars);
  const idsOf = (kind: string) => reached.filter((unlock) => unlock.kind === kind).map((u) => u.id);
  const chapterIds = CHAPTERS.map((chapter) => chapter.id as number);
  return {
    chapters: unionSorted(readIntList(input.chapters, chapterIds), [
      1,
      ...idsOf("chapter").map(Number),
    ]),
    boards: unionIds(
      readStringList(
        input.boards,
        BOARD_THEMES.map((t) => t.id),
      ),
      [...FREE_BOARD_THEMES, ...idsOf("board")],
      BOARD_THEMES.map((t) => t.id),
    ),
    pieces: unionIds(
      readStringList(
        input.pieces,
        PIECE_SETS.map((s) => s.id),
      ),
      [...FREE_PIECE_SETS, ...idsOf("pieces")],
      PIECE_SETS.map((s) => s.id),
    ),
  };
};

const unionIds = (
  stored: readonly string[],
  reached: readonly string[],
  order: readonly string[],
): string[] => {
  const merged = new Set([order[0] ?? "", ...stored, ...reached]);
  return order.filter((id) => merged.has(id));
};
