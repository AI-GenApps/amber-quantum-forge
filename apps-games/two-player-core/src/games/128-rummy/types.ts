import type { MatchMode, PerSeat, Seat } from "../../match/seats";

export type RummyAction =
  | { type: "take"; from: "stock" | "pile" }
  | { type: "drop"; card: number }
  | { type: "close"; card: number }
  | { type: "next" };

export interface RummyResult {
  closer: Seat | null;
  /** Loose cards kept, all seven used, seven in one run, or the stock ran out. */
  kind: "close" | "seven" | "run" | "stock";
  groups: PerSeat<number[][]>;
  /** The other seat's cards laid off on the closer's groups. */
  laid: number[];
  loose: PerSeat<number[]>;
  /** Points added, usually negative. */
  change: PerSeat<number>;
}

export interface LastTurn {
  seat: Seat;
  kind: "stock" | "pile" | "drop" | "close";
  /** Null for a card from the stock, which only its holder may know. */
  card: number | null;
}

export interface RummyState {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  step: "take" | "drop";
  deal: number;
  starter: Seat;
  turn: Seat | null;
  hands: PerSeat<number[]>;
  /** The top card is the last one, here and on the pile. */
  stock: number[];
  pile: number[];
  /** The card taken from the pile this turn. */
  taken: number | null;
  /** Cards each seat took from the pile and still holds. */
  known: PerSeat<number[]>;
  /** Finished turns in this deal. */
  turns: number;
  /** The stock was shuffled anew once. */
  renewed: boolean;
  /** Starts at 50 and may go below 0. */
  scores: PerSeat<number>;
  last: LastTurn | null;
  result: RummyResult | null;
  winner: Seat | "draw" | null;
}

export interface RummyView {
  you: Seat;
  turn: Seat | null;
  winner: Seat | "draw" | null;
  phase: "play" | "summary" | "over";
  step: "take" | "drop";
  deal: number;
  starter: Seat;
  hand: number[];
  sizes: PerSeat<number>;
  /** How many cards are left; their order is never sent. */
  stock: number;
  pile: number[];
  /** Your card taken from the pile this turn. */
  taken: number | null;
  /** Cards the rival took from the pile and still holds. */
  known: number[];
  /** Your cards that would close if put down now. */
  canClose: number[];
  /** Finished turns in this deal; closing needs two. */
  turns: number;
  renewed: boolean;
  scores: PerSeat<number>;
  last: LastTurn | null;
  result: RummyResult | null;
}
