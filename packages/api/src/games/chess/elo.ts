import {
  type ChessResult,
  K_ESTABLISHED,
  K_PROVISIONAL,
  PROVISIONAL_GAMES,
  RATING_FLOOR,
} from "./contracts";

export const expectedScore = (rating: number, opponent: number): number =>
  1 / (1 + 10 ** ((opponent - rating) / 400));

export const kFactor = (ratedGames: number): number =>
  ratedGames < PROVISIONAL_GAMES ? K_PROVISIONAL : K_ESTABLISHED;

const roundHalfAway = (value: number): number => {
  const rounded = Math.round(Math.abs(value));
  return (value < 0 ? -rounded : rounded) + 0;
};

export interface EloSide {
  rating: number;
  games: number;
}

export interface EloOutcome {
  white: { rating: number; games: number; delta: number };
  black: { rating: number; games: number; delta: number };
}

const SCORES: Record<ChessResult, number> = { "1-0": 1, "0-1": 0, "1/2-1/2": 0.5 };

/** Both ratings are computed from the pre-game values; each side uses its own K. */
export const applyElo = (white: EloSide, black: EloSide, result: ChessResult): EloOutcome => {
  const whiteScore = SCORES[result];
  const side = (self: EloSide, opponent: EloSide, score: number) => {
    const change = kFactor(self.games) * (score - expectedScore(self.rating, opponent.rating));
    const rating = Math.max(RATING_FLOOR, roundHalfAway(self.rating + change));
    return { rating, games: self.games + 1, delta: rating - self.rating };
  };
  return { white: side(white, black, whiteScore), black: side(black, white, 1 - whiteScore) };
};

/** Quick-match rating window (Elo points) after a ticket has waited `ageMs`. */
export const matchWindow = (
  ageMs: number,
  base: number,
  step: number,
  stepMs: number,
  max: number,
): number => Math.min(max, base + step * Math.floor(Math.max(0, ageMs) / stepMs));
