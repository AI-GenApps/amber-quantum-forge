import type { MatchMode, PerSeat, Seat } from "../../match/seats";

export type TintAction =
  /** `color` is chosen for an Any card and left out for every other card. */
  | { type: "lay"; card: number; color?: number }
  | { type: "draw" }
  | { type: "pass" }
  | { type: "next" };

export interface DealResult {
  /** Null when stuck hands are equal. */
  winner: Seat | null;
  points: number;
  reason: "out" | "stuck";
  /** The value of each hand. */
  left: PerSeat<number>;
}

export interface LastMove {
  seat: Seat;
  kind: "lay" | "draw" | "pass";
  /** Null for a draw or a pass: a drawn card is never named. */
  card: number | null;
  /** The colour in play after a lay. */
  color: number | null;
  /** Cards the other player had to take. */
  added: number;
}

export interface TintState {
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  turn: Seat | null;
  deal: number;
  starter: Seat;
  hands: PerSeat<number[]>;
  /** The draw pile, top last. */
  pile: number[];
  /** The discards, top last. */
  played: number[];
  color: number;
  /** The card just drawn, while it may still be laid. */
  drawn: number | null;
  passes: number;
  actions: number;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: DealResult | null;
  winner: Seat | "draw" | null;
}

export interface TintView {
  you: Seat;
  turn: Seat | null;
  phase: "play" | "summary" | "over";
  deal: number;
  starter: Seat;
  hand: number[];
  /** The other hand, once the deal is over. */
  rival: number[] | null;
  sizes: PerSeat<number>;
  pile: number;
  played: number[];
  color: number;
  /** Set only for the seat to move, after it drew a card that fits. */
  drawn: number | null;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: DealResult | null;
  winner: Seat | "draw" | null;
}
