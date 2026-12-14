import type { PerSeat, Seat } from "../../match/seats";

/** A tap on a symbol of the seat's own card, named by its pool index (0 to 23). */
export interface TapAction {
  readonly type: "tap";
  readonly symbol: number;
}

/** One symbol on a round card. Positions are in card units: the card is the unit circle. */
export interface Placed {
  /** Pool index of the symbol. */
  readonly symbol: number;
  readonly x: number;
  readonly y: number;
  /** 0 small, 1 medium, 2 large; see `SCALE_RADIUS`. */
  readonly scale: 0 | 1 | 2;
  /** Degrees. */
  readonly rotation: number;
}

export type Card = readonly Placed[];

/** One deal: a card for each seat and the one symbol they share. */
export interface Deal {
  readonly index: number;
  readonly cards: PerSeat<Card>;
  readonly shared: number;
}

export type DealPhase = "open" | "result";

export interface SymbolState {
  readonly deal: Deal;
  readonly phase: DealPhase;
  readonly scores: PerSeat<number>;
  /** Fixed steps played; the clock of the round. */
  readonly tick: number;
  /** Tick at which the open deal began. */
  readonly openedAt: number;
  /** Tick until which the result of a finished deal stays up. */
  readonly resultUntil: number;
  /** Tick until which each seat is locked out of the open deal. */
  readonly lockedUntil: PerSeat<number>;
  /** Wrong taps in the current deal, per seat. */
  readonly wrongTaps: PerSeat<number>;
  /** Who took the last finished deal; null while open or when it timed out. */
  readonly dealWinner: Seat | null;
}

/** Public: both cards lie on the same screen. The shared symbol is named only once a deal is over. */
export interface SymbolView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: DealPhase;
  readonly dealIndex: number;
  readonly cards: PerSeat<Card>;
  readonly scores: PerSeat<number>;
  /** Steps of lockout left for each seat. */
  readonly locked: PerSeat<number>;
  readonly wrongTaps: PerSeat<number>;
  /** Steps left before the open deal is dropped. */
  readonly timeLeft: number;
  readonly dealWinner: Seat | null;
  /** The shared symbol, revealed in the result phase only. */
  readonly revealed: number | null;
}
