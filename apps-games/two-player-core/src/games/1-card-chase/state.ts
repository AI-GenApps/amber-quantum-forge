import type { Deck } from "../../kits/card";
import type { Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";
import type { Card } from "./cards";
import type { MoveAction, Pawns } from "./moves";

/** After both seats have drawn this many cards without a winner, the leader on progress wins. */
export const DRAW_CAP = 90;

export type ChaseAction = { readonly type: "draw" } | MoveAction;

export type ChasePhase = "draw" | "move";

/** What the last play did, for the view's animation and sound. */
export interface LastPlay {
  readonly seat: Seat;
  readonly card: Card;
  /** "pass": the drawn card had no legal move. */
  readonly kind: "move" | "swap" | "pass";
  readonly pawn: number | null;
  readonly from: number;
  readonly to: number;
  /** The rival pawn sent to base. */
  readonly bumped: number | null;
}

export interface ChaseState {
  readonly turn: Seat;
  readonly phase: ChasePhase;
  readonly pawns: Pawns;
  readonly deck: Deck<Card>;
  /** The card shown in the middle: the one to play in phase "move", else the last card drawn. */
  readonly shown: Card | null;
  readonly shownBy: Seat | null;
  /** True once this turn has used its extra draw from a "2". */
  readonly extra: boolean;
  /** Cards drawn so far by each seat. */
  readonly draws: { readonly p1: number; readonly p2: number };
  readonly last: LastPlay | null;
  readonly winner: Seat | "draw" | null;
}

/** Everything is public: the shown card, the deck size and the discard pile (the deck order is not). */
export interface ChaseView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly phase: ChasePhase;
  readonly pawns: Pawns;
  readonly shown: Card | null;
  readonly shownBy: Seat | null;
  readonly deckLeft: number;
  readonly discard: readonly Card[];
  readonly extra: boolean;
  readonly draws: { readonly p1: number; readonly p2: number };
  readonly last: LastPlay | null;
  readonly winner: Seat | "draw" | null;
}

export type ChaseCore = GameCore<ChaseState, ChaseAction, ChaseView>;
