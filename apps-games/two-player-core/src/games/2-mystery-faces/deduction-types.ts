import type { PerSeat, Seat } from "../../match/seats";

/**
 * Roster-agnostic types for the hidden-face deduction engine. Mystery Faces (2) and Animal Quiz
 * (97) both build on them: each game supplies its own roster of items and its own question table,
 * and keeps its own core and id.
 */
export interface DeductionQuestion<F> {
  /** Short text for the question sheet. */
  readonly label: string;
  /** The honest answer about one item of the roster. */
  readonly test: (item: F) => boolean;
}

export interface DeductionRoster<F> {
  /** The items; an item's id is its index here. */
  readonly items: readonly F[];
  /** The fixed question menu; a question's id is its index here. */
  readonly questions: readonly DeductionQuestion<F>[];
}

export type DeductionAction =
  | { readonly kind: "pick"; readonly face: number }
  | { readonly kind: "ask"; readonly question: number }
  | { readonly kind: "guess"; readonly face: number }
  | { readonly kind: "done" };

/**
 * `pick`: the seat in `turn` chooses its secret. `ask`: the seat in `turn` asks or guesses.
 * `answered`: the answer is on screen, the seat taps "done". `over`: the round is decided.
 */
export type DeductionPhase = "pick" | "ask" | "answered" | "over";

/** One question a seat asked and the answer the game worked out for the rival's secret. */
export interface Exchange {
  readonly question: number;
  readonly answer: boolean;
}

export interface DeductionState {
  readonly firstSeat: Seat;
  readonly turn: Seat;
  readonly phase: DeductionPhase;
  /** Grid layout: `layout[position]` is the id of the item shown there (a fresh shuffle each round). */
  readonly layout: readonly number[];
  /** Each seat's secret item, null until it has picked. */
  readonly secrets: PerSeat<number | null>;
  /** What each seat has asked, in order, with the answers. */
  readonly asked: PerSeat<readonly Exchange[]>;
  /** The guess that decided the round. */
  readonly guess: { readonly seat: Seat; readonly face: number } | null;
  readonly winner: Seat | null;
}

/** What one seat may see: its own secret, its own questions, never the rival's secret before the end. */
export interface DeductionView {
  readonly you: Seat;
  readonly firstSeat: Seat;
  readonly turn: Seat;
  readonly phase: DeductionPhase;
  readonly layout: readonly number[];
  /** This seat's secret item, null before it has picked. */
  readonly secret: number | null;
  /** True once the rival has picked a secret. */
  readonly rivalPicked: boolean;
  /** The questions this seat asked, with the answers about the rival's item. */
  readonly asked: readonly Exchange[];
  /** The questions the rival asked about this seat's item, with the answers. */
  readonly askedOfMe: readonly Exchange[];
  /** Items this seat's answers have not ruled out yet. */
  readonly candidates: readonly number[];
  readonly guess: { readonly seat: Seat; readonly face: number } | null;
  readonly winner: Seat | null;
  /** Both secrets, only once the round is over. */
  readonly reveal: PerSeat<number> | null;
}
