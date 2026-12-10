import { K_EARLY, K_EARLY_GAMES, K_LATER, RATING_FLOOR, START_RATING } from "../economy";

export type Score = 0 | 0.5 | 1;

export interface RatingState {
  readonly rating: number;
  readonly ratedGames: number;
  readonly peak: number;
}

export interface RatingUpdate {
  readonly rating: number;
  readonly games: number;
  readonly delta: number;
}

export interface GameOptions {
  readonly vsAi: boolean;
  readonly hintsUsed: number;
  readonly takebacks: number;
}

export const initialRating = (): RatingState => ({
  rating: START_RATING,
  ratedGames: 0,
  peak: START_RATING,
});

export const expectedScore = (rating: number, opponent: number): number =>
  1 / (1 + 10 ** ((opponent - rating) / 400));

export const kFactor = (ratedGames: number): number =>
  ratedGames < K_EARLY_GAMES ? K_EARLY : K_LATER;

export const roundHalfAway = (value: number): number => {
  const rounded = Math.round(Math.abs(value));
  return (value < 0 ? -rounded : rounded) + 0;
};

export const isRated = (options: GameOptions): boolean =>
  options.vsAi && options.hintsUsed === 0 && options.takebacks === 0;

export const applyResult = (
  rating: number,
  games: number,
  opponent: number,
  score: Score,
): RatingUpdate => {
  const change = kFactor(games) * (score - expectedScore(rating, opponent));
  const next = Math.max(RATING_FLOOR, roundHalfAway(rating + change));
  return { rating: next, games: games + 1, delta: next - rating };
};

export const applyRated = (
  state: RatingState,
  opponent: number,
  score: Score,
): RatingState & { readonly delta: number } => {
  const update = applyResult(state.rating, state.ratedGames, opponent, score);
  return {
    rating: update.rating,
    ratedGames: update.games,
    peak: Math.max(state.peak, update.rating),
    delta: update.delta,
  };
};
