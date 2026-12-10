import type { PersonaId } from "../ai/personas";
import type { GameResultToken } from "../game";
import { BLACK, type Color, WHITE } from "../types";
import { bestStars, type StarCount, starsFor } from "./stars";

export type Outcome = "win" | "draw" | "loss";

export interface DifficultyRecord {
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
}

export type OpponentRecords = Readonly<Record<PersonaId, DifficultyRecord>>;

export interface GameStats {
  readonly byOpponent: OpponentRecords;
  readonly passGames: number;
  readonly longestGame: number;
  readonly fastestWin: number | null;
}

export interface FinishedGameInfo {
  readonly opponent: PersonaId | null;
  readonly playerColor: Color;
  readonly result: GameResultToken;
  readonly plies: number;
}

export const PERSONA_IDS: readonly PersonaId[] = ["pip", "odette", "ravi", "ingrid", "cordelia"];

const EMPTY_RECORD: DifficultyRecord = { wins: 0, draws: 0, losses: 0 };

export const emptyGameStats = (): GameStats => ({
  byOpponent: {
    pip: EMPTY_RECORD,
    odette: EMPTY_RECORD,
    ravi: EMPTY_RECORD,
    ingrid: EMPTY_RECORD,
    cordelia: EMPTY_RECORD,
  },
  passGames: 0,
  longestGame: 0,
  fastestWin: null,
});

export const outcomeFor = (result: GameResultToken, playerColor: Color): Outcome | null => {
  if (result === "*") return null;
  if (result === "1/2-1/2") return "draw";
  const whiteWon = result === "1-0";
  return whiteWon === (playerColor === WHITE) ? "win" : "loss";
};

export const fullMoves = (plies: number): number => Math.ceil(plies / 2);

export const playerMoves = (plies: number, playerColor: Color): number =>
  playerColor === BLACK ? Math.floor(plies / 2) : Math.ceil(plies / 2);

export const recordCount = (record: DifficultyRecord): number =>
  record.wins + record.draws + record.losses;

export const gamesVsAi = (stats: GameStats): number =>
  PERSONA_IDS.reduce((sum, id) => sum + recordCount(stats.byOpponent[id]), 0);

export const gamesTotal = (stats: GameStats): number => gamesVsAi(stats) + stats.passGames;

const bump = (record: DifficultyRecord, outcome: Outcome): DifficultyRecord => ({
  wins: record.wins + (outcome === "win" ? 1 : 0),
  draws: record.draws + (outcome === "draw" ? 1 : 0),
  losses: record.losses + (outcome === "loss" ? 1 : 0),
});

export const recordGame = (stats: GameStats, info: FinishedGameInfo): GameStats => {
  if (info.result === "*" || info.plies < 0) return stats;
  const longestGame = Math.max(stats.longestGame, fullMoves(info.plies));
  if (info.opponent === null) {
    return { ...stats, passGames: stats.passGames + 1, longestGame };
  }
  const outcome = outcomeFor(info.result, info.playerColor);
  if (outcome === null) return stats;
  const own = playerMoves(info.plies, info.playerColor);
  const fastestWin =
    outcome === "win" && own > 0
      ? Math.min(stats.fastestWin ?? Number.POSITIVE_INFINITY, own)
      : stats.fastestWin;
  return {
    byOpponent: {
      ...stats.byOpponent,
      [info.opponent]: bump(stats.byOpponent[info.opponent], outcome),
    },
    passGames: stats.passGames,
    longestGame,
    fastestWin,
  };
};

export interface PuzzleResult {
  readonly stars: StarCount;
  readonly bestSeconds: number | null;
  readonly attempts: number;
  readonly wrongMoves: number;
}

export interface PuzzleAttempt {
  readonly solved: boolean;
  readonly hints: number;
  readonly shownSolution: boolean;
  readonly seconds: number;
  readonly wrongMoves: number;
}

export type PuzzleResults = Readonly<Record<string, PuzzleResult>>;

export const emptyPuzzleResult = (): PuzzleResult => ({
  stars: 0,
  bestSeconds: null,
  attempts: 0,
  wrongMoves: 0,
});

export const recordPuzzle = (
  results: PuzzleResults,
  id: string,
  attempt: PuzzleAttempt,
): PuzzleResults => {
  const before = results[id] ?? emptyPuzzleResult();
  const wrongMoves = before.wrongMoves + Math.max(0, Math.floor(attempt.wrongMoves));
  const attempts = before.attempts + 1;
  if (!attempt.solved) return { ...results, [id]: { ...before, attempts, wrongMoves } };
  const stars = bestStars(before.stars, starsFor(attempt.hints, attempt.shownSolution));
  const timed = !attempt.shownSolution && attempt.seconds > 0 && Number.isFinite(attempt.seconds);
  const bestSeconds = timed
    ? Math.min(before.bestSeconds ?? Number.POSITIVE_INFINITY, attempt.seconds)
    : before.bestSeconds;
  return { ...results, [id]: { stars, bestSeconds, attempts, wrongMoves } };
};
