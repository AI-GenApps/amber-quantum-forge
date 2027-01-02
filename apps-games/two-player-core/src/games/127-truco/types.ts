import type { MatchMode, PerSeat, Seat } from "../../match/seats";
import type { Rules } from "./sets";

export type EnvidoCall = "envido" | "real" | "falta";
/** "truco" asks for the next value, whatever that raise is called. */
export type Word = EnvidoCall | "truco";

export type TrucoAction =
  | { type: "throw"; card: number }
  | { type: "say"; word: Word }
  | { type: "reply"; yes: boolean }
  | { type: "leave" }
  | { type: "next" };

export type Trick = Seat | "tie";

export interface Envido {
  kind: "won" | "refused";
  winner: Seat;
  points: number;
}

export interface LastMove {
  seat: Seat;
  kind: "throw" | "say" | "yes" | "no" | "leave";
  /** The call said, or the one answered. */
  word: Word | null;
  /** What the hand would be, or now is, worth after a truco call or its answer. */
  to: number | null;
}

export interface HandResult {
  /** Null when all three tricks tie and nobody scores. */
  winner: Seat | null;
  points: number;
}

export interface TrucoState {
  rules: Rules;
  mode: MatchMode;
  phase: "play" | "summary" | "over";
  /** Who must do what: choose the hand of eleven, throw or call, or answer a call. */
  step: "eleven" | "play" | "envido" | "truco";
  deal: number;
  /** The first player of this hand, who also wins an envido tie. */
  starter: Seat;
  turn: Seat | null;
  /** Whose card is next, kept while a question waits. */
  mover: Seat;
  /** The three cards of each seat, unchanged for the whole hand. */
  dealt: PerSeat<number[]>;
  hands: PerSeat<number[]>;
  /** Cards played, one for each trick. */
  table: PerSeat<number[]>;
  tricks: Trick[];
  /** The turned card of a rule set that has one. */
  vira: number | null;
  /** What the hand is worth now. */
  value: number;
  /** Who may raise next; null means either. */
  raiser: Seat | null;
  raise: { by: Seat; to: number } | null;
  chain: EnvidoCall[];
  /** Who made the last envido call. */
  asker: Seat | null;
  envido: Envido | null;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: HandResult | null;
  winner: Seat | null;
}

export interface TrucoView {
  rules: Rules;
  you: Seat;
  turn: Seat | null;
  winner: Seat | null;
  phase: "play" | "summary" | "over";
  step: "eleven" | "play" | "envido" | "truco";
  deal: number;
  starter: Seat;
  target: number;
  /** Your own unplayed cards. */
  hand: number[];
  sizes: PerSeat<number>;
  table: PerSeat<number[]>;
  tricks: Trick[];
  vira: number | null;
  value: number;
  raise: { by: Seat; to: number } | null;
  chain: EnvidoCall[];
  asker: Seat | null;
  /** The calls you may make now. */
  can: Word[];
  /** Your own envido count, null in a set without envido. */
  mine: number | null;
  envido:
    | (Envido & {
        /** The counts said aloud. A count not higher than the first player's stays secret. */
        said: PerSeat<number | null>;
        /** The winner's counting cards, once the hand is over. */
        cards: number[];
      })
    | null;
  scores: PerSeat<number>;
  last: LastMove | null;
  result: HandResult | null;
}
