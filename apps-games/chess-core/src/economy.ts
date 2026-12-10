import type { PersonaId } from "./ai/personas";
import { STARS_PER_PUZZLE, TOTAL_PUZZLES } from "./content/chapters";
import type { ChapterId } from "./content/types";

export const START_RATING = 800;
export const K_EARLY = 32;
export const K_LATER = 20;
export const K_EARLY_GAMES = 20;
export const RATING_FLOOR = 100;

export const OPPONENT_RATINGS: Readonly<Record<PersonaId, number>> = {
  pip: 600,
  odette: 1000,
  ravi: 1350,
  ingrid: 1700,
  cordelia: 2000,
};

export const MAX_STARS = TOTAL_PUZZLES * STARS_PER_PUZZLE;

export const CHAPTER_UNLOCK_STARS: Readonly<Record<ChapterId, number>> = {
  1: 0,
  2: 24,
  3: 60,
  4: 105,
};

export interface Cosmetic {
  readonly id: string;
  readonly name: string;
  readonly stars: number;
}

export const BOARD_THEMES: readonly Cosmetic[] = [
  { id: "walnut-ivory", name: "Walnut and Ivory", stars: 0 },
  { id: "felt-parchment", name: "Felt and Parchment", stars: 12 },
  { id: "slate-brass", name: "Slate and Brass", stars: 36 },
  { id: "midnight-study", name: "Midnight Study", stars: 72 },
];

export const PIECE_SETS: readonly Cosmetic[] = [
  { id: "ivory-ebony", name: "Ivory and Ebony", stars: 0 },
  { id: "boxwood-rosewood", name: "Boxwood and Rosewood", stars: 24 },
  { id: "brass-ink", name: "Brass and Ink", stars: 48 },
  { id: "glass", name: "Glass", stars: 96 },
];

export const DEFAULT_BOARD_THEME = "walnut-ivory";
export const DEFAULT_PIECE_SET = "ivory-ebony";

export interface Medallion {
  readonly days: number;
  readonly piece: string;
}

export const MEDALLIONS: readonly Medallion[] = [
  { days: 3, piece: "Pawn" },
  { days: 7, piece: "Knight" },
  { days: 14, piece: "Bishop" },
  { days: 30, piece: "Rook" },
  { days: 60, piece: "Queen" },
  { days: 100, piece: "King" },
];

export const FREEZE_CAP = 1;
export const HISTORY_LIMIT = 30;
