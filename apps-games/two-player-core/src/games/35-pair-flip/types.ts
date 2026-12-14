import type { PerSeat, Seat } from "../../match/seats";

/** 4 columns by 5 rows of cards, ten pairs. Indices run row by row from the top-left of the table. */
export const COLUMNS = 4;
export const ROWS = 5;
export const CARD_COUNT = COLUMNS * ROWS;
export const SYMBOL_COUNT = CARD_COUNT / 2;

/** The ten code-drawn symbols; a card holds the index into this list. */
export const SYMBOLS = [
  "anchor",
  "bell",
  "key",
  "leaf",
  "drop",
  "gem",
  "bolt",
  "kite",
  "moon",
  "sail",
] as const;
export type SymbolName = (typeof SYMBOLS)[number];

/** Steps a mismatched pair stays visible before the table turns it back (1 s). The view blocks taps meanwhile. */
export const MISMATCH_HOLD_TICKS = 60;

export interface FlipAction {
  readonly flip: number;
}

/** One card shown face up, in the public history every seat and bot may read. */
export interface Reveal {
  readonly pos: number;
  readonly symbol: number;
  /** Index of the attempt (a pair of flips) in which the card was shown, from 0. */
  readonly attempt: number;
}

export interface PairFlipState {
  /** Symbol index at every position. Hidden: only face-up cards reach a view. */
  readonly layout: readonly number[];
  /** The seat that claimed the pair at a position, or null while it is still on the table. */
  readonly claimed: readonly (Seat | null)[];
  readonly turn: Seat;
  /** Position of the first card of the current attempt, or null. */
  readonly first: number | null;
  /** The two cards of the last mismatch: shown face up until the next flip turns them back. */
  readonly mismatch: readonly [number, number] | null;
  readonly pairs: PerSeat<number>;
  /** Attempts finished so far (a match or a mismatch each count one). */
  readonly attempts: number;
  readonly history: readonly Reveal[];
}

/** One position as a seat sees it. */
export type CardView =
  | { readonly state: "down" }
  | { readonly state: "up"; readonly symbol: number }
  | { readonly state: "claimed"; readonly symbol: number; readonly owner: Seat };

export interface PairFlipView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly cards: readonly CardView[];
  readonly first: number | null;
  readonly mismatch: readonly [number, number] | null;
  readonly pairs: PerSeat<number>;
  readonly pairsLeft: number;
  readonly attempts: number;
  /** Every card shown so far, oldest first. A bot builds its memory from this and nothing else. */
  readonly history: readonly Reveal[];
}
