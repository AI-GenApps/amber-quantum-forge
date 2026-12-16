import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import type { CardId } from "./cards";

/** Points to win the round (and the match). */
export const POINTS_TO_WIN = 6;
/** Cards dealt at the start. */
export const START_CARDS = 12;
/** The table never grows past this many cards. */
export const MAX_TABLE = 21;
/** 4 s to tap three cards after pressing claim. */
export const CLAIM_TICKS = 240;
/** 0.6 s lock after a wrong trio or a timeout. */
export const REOPEN_TICKS = 36;
/** New cards fade in for 0.4 s after a valid trio (view only; claims stay open). */
export const FADE_TICKS = 24;

export type TriAction =
  | { readonly type: "claim" }
  | { readonly type: "pick"; readonly card: number }
  | { readonly type: "unpick"; readonly card: number };

export interface Claim {
  readonly seat: Seat;
  /** Steps left to finish the trio. */
  readonly left: number;
  /** Table indexes picked so far, in order. */
  readonly picks: readonly number[];
}

export interface Flash {
  readonly seat: Seat;
  readonly ok: boolean;
  /** The table cards of the trio the seat tried, as they were before removal. */
  readonly cards: readonly CardId[];
}

export interface TriState {
  readonly tick: number;
  /** Cards on the table, by table index. */
  readonly table: readonly CardId[];
  /** Cards still to deal, next card first. */
  readonly deck: readonly CardId[];
  readonly claim: Claim | null;
  /** Steps until the table reopens after a failed claim. */
  readonly cooldown: number;
  /** Steps of fade-in left on freshly dealt cards. */
  readonly fade: number;
  /** Counts every claim start and end, so a bot knows when the table is a new puzzle. */
  readonly epoch: number;
  readonly scores: PerSeat<number>;
  readonly lastResult: Flash | null;
  /** The deck is empty and no trio remains. */
  readonly over: boolean;
  readonly winner: Seat | "draw" | null;
}

/** Everything on the table is public, so a seat's view is the state minus the deck order. */
export interface TriView {
  readonly you: Seat;
  readonly tick: number;
  readonly table: readonly CardId[];
  readonly deckLeft: number;
  readonly claim: Claim | null;
  readonly cooldown: number;
  readonly fade: number;
  readonly epoch: number;
  readonly scores: PerSeat<number>;
  readonly lastResult: Flash | null;
  readonly over: boolean;
  readonly winner: Seat | "draw" | null;
}

export type TriCore = GameCore<TriState, TriAction, TriView>;
