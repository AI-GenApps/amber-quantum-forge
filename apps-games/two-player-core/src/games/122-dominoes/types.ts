import type { MatchMode, PerSeat, Seat } from "../../match/seats";

export type End = "left" | "right";

export type DominoesAction =
  | { type: "lay"; tile: number; end: End }
  | { type: "draw" }
  | { type: "pass" }
  | { type: "next" };

export interface Link {
  tile: number;
  /** The larger number is on the left. */
  flip: boolean;
}

export interface DealResult {
  /** Null when blocked hands are equal. */
  winner: Seat | null;
  points: number;
  reason: "out" | "blocked";
  pips: PerSeat<number>;
}

export interface LastMove {
  seat: Seat;
  kind: "lay" | "draw" | "pass";
  /** Null for a draw or a pass: a drawn tile is never named. */
  tile: number | null;
}

export interface DominoesState {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  turn: Seat | null;
  deal: number;
  starter: Seat;
  hands: PerSeat<number[]>;
  stock: number[];
  chain: Link[];
  /** Index of the opening tile in the chain. */
  opening: number;
  passes: number;
  /** Numbers each seat is publicly known not to hold. */
  missing: PerSeat<number[]>;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: DealResult | null;
  winner: Seat | "draw" | null;
}

export interface DominoesView {
  you: Seat;
  turn: Seat | null;
  phase: "play" | "summary" | "over";
  deal: number;
  starter: Seat;
  hand: number[];
  /** The other hand, once the deal is over. */
  rival: number[] | null;
  sizes: PerSeat<number>;
  stock: number;
  chain: Link[];
  opening: number;
  missing: PerSeat<number[]>;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: DealResult | null;
  winner: Seat | "draw" | null;
}
