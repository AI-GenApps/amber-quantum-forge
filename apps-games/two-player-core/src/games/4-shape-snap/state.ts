import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore, RoundOutcome } from "../../match/types";
import { type Deal, dealCard } from "./deal";
import { type Card, correctIndex, TRAY_SIZE, type Tray } from "./items";

/** The only action: tap a tray item, 0 to 4. Index 0 is the same item for both seats. */
export interface SnapAction {
  readonly tap: number;
}

/** First to win this many cards takes the round. */
export const CARDS_TO_WIN = 5;
/** 0.4 s fade-in: a tap now is too early. */
export const REVEAL_TICKS = 24;
/** A card nobody answers within 8 s is dropped. */
export const DROP_TICKS = 480;
/** A wrong or early tap locks that seat out for 1 s. */
export const LOCKOUT_TICKS = 60;
/** 0.6 s of flashing the right item before the next card. */
export const WON_TICKS = 36;

export type SnapPhase = "reveal" | "open" | "won";

export interface SnapState {
  readonly phase: SnapPhase;
  /** Steps since the card was dealt (since it was won, in the "won" phase). */
  readonly age: number;
  /** Cards dealt so far this round, counting from 1. */
  readonly dealt: number;
  readonly card: Card;
  readonly tray: Tray;
  /** Steps of lockout left per seat. */
  readonly locks: PerSeat<number>;
  /** Wrong or early taps per seat on this card. */
  readonly faults: PerSeat<number>;
  /** Cards won per seat this round. */
  readonly cards: PerSeat<number>;
  /** Who took the last card and which item they tapped, while it flashes. */
  readonly flash: { readonly seat: Seat; readonly index: number } | null;
  readonly winner: Seat | null;
}

/** Everything on screen is public, so a seat's view is the state plus who it is. */
export type SnapView = SnapState & { readonly you: Seat };

export type SnapCore = GameCore<SnapState, SnapAction, SnapView>;

type CardFields = Pick<SnapState, "phase" | "age" | "dealt" | "card" | "tray" | "faults" | "flash">;

/** The fields that start over with every new card. */
const cardFields = (dealt: number, deal: Deal): CardFields => ({
  ...deal,
  phase: "reveal",
  age: 0,
  dealt,
  faults: { p1: 0, p2: 0 },
  flash: null,
});

export const initialState = (rng: Rng): SnapState => ({
  ...cardFields(1, dealCard(rng)),
  locks: { p1: 0, p2: 0 },
  cards: { p1: 0, p2: 0 },
  winner: null,
});

const isTap = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < TRAY_SIZE;

/** Taps are open while a card is fading in or waiting, to a seat that is not locked out. */
export const isLegal = (state: SnapState, seat: Seat, action: SnapAction): boolean =>
  (state.phase === "reveal" || state.phase === "open") &&
  state.winner === null &&
  (seat === "p1" || seat === "p2") &&
  state.locks[seat] === 0 &&
  isTap(action?.tap);

export const apply = (state: SnapState, seat: Seat, action: SnapAction): SnapState => {
  if (!isLegal(state, seat, action)) {
    throw new RangeError(`shape snap: ${seat} cannot tap ${String(action?.tap)} now`);
  }
  const correct = state.phase === "open" && action.tap === correctIndex(state.card, state.tray);
  if (!correct) {
    return {
      ...state,
      locks: { ...state.locks, [seat]: LOCKOUT_TICKS },
      faults: { ...state.faults, [seat]: state.faults[seat] + 1 },
    };
  }
  const cards = { ...state.cards, [seat]: state.cards[seat] + 1 };
  return {
    ...state,
    phase: "won",
    age: 0,
    cards,
    flash: { seat, index: action.tap },
    winner: cards[seat] >= CARDS_TO_WIN ? seat : null,
  };
};

const tickLock = (n: number): number => (n > 0 ? n - 1 : 0);

export const step = (state: SnapState, rng: Rng): SnapState => {
  if (state.winner !== null) return state;
  const aged: SnapState = {
    ...state,
    age: state.age + 1,
    locks: { p1: tickLock(state.locks.p1), p2: tickLock(state.locks.p2) },
  };
  if (state.phase === "reveal") return aged.age >= REVEAL_TICKS ? { ...aged, phase: "open" } : aged;
  const over = state.phase === "open" ? aged.age >= DROP_TICKS : aged.age >= WON_TICKS;
  return over ? { ...aged, ...cardFields(aged.dealt + 1, dealCard(rng)) } : aged;
};

export const outcome = (state: SnapState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: SnapState, seat: Seat): SnapView => ({ ...state, you: seat });
