import type { PerSeat, Seat } from "../../match/seats";

/** The six toppings of the tray, by id: tomato, mushroom, basil, cheese, anchovy, salami. */
export const TOPPING_NAMES = [
  "tomato",
  "mushroom",
  "basil",
  "cheese",
  "anchovy",
  "salami",
] as const;
export const TOPPING_COUNT = TOPPING_NAMES.length;
/** The pizza has four spots; a round uses the first 3 or 4 of them. */
export const SPOT_COUNT = 4;
/** No topping kind may appear more than this often in one pattern. */
export const MAX_PER_KIND = 2;

/** Fixed steps (60 per second) for each stage of a round. */
export const HOLD_TICKS = 48;
export const BEAT_TICKS = 36;
/** The round closes this long after the first bell... */
export const BELL_GRACE_TICKS = 1200;
/** ...or this long after the build phase opened, whichever comes first. */
export const BUILD_LIMIT_TICKS = 2700;

/** `demo`: the pattern drops onto the pizza. `beat`: the pizza is clear, "your turn". `build`: tap toppings, ring. */
export type ToppingPhase = "demo" | "beat" | "build" | "over";

export type ToppingAction =
  | { readonly type: "place"; readonly topping: number }
  | { readonly type: "undo" }
  | { readonly type: "bell" };

export interface ToppingState {
  /** Toppings in the pattern: 3 in rounds 1 and 2, 4 in rounds 3 to 5. */
  readonly k: number;
  /** Steps between two toppings in the demo: 54 (0.9 s) or 42 (0.7 s). */
  readonly interval: number;
  /** The pattern for spots 1 to k. */
  readonly pattern: readonly number[];
  /** Steps played in this round. */
  readonly tick: number;
  readonly phase: ToppingPhase;
  /** The step on which the build phase opens. */
  readonly buildAt: number;
  /** What each seat has put on its pizza, spot 1 first. */
  readonly pizza: PerSeat<readonly number[]>;
  /** The step each seat rang its bell on, null until it has. */
  readonly bells: PerSeat<number | null>;
  /** Seats in the order their bells were accepted (breaks a same-step tie). */
  readonly bellOrder: readonly Seat[];
  /**
   * Who wins if both pizzas are right and both bells rang on the same step. Drawn when the round
   * starts, so a same-step tie is not decided by which input was read first.
   */
  readonly tieBreak: Seat;
  /** Per seat: rang the bell with the whole pattern right. Set when the round is over. */
  readonly correct: PerSeat<boolean>;
  /** The winner, "draw" when nobody was right, null while the round runs. */
  readonly winner: Seat | "draw" | null;
}

export interface ToppingView {
  readonly you: Seat;
  readonly phase: ToppingPhase;
  /** Steps played in this round. */
  readonly tick: number;
  /** How many toppings the pattern has. */
  readonly k: number;
  /** The toppings dropped so far, during the demo phase only (the whole pattern during the hold). */
  readonly demo: readonly number[] | null;
  /** This seat's own pizza. */
  readonly pizza: readonly number[];
  /** How many toppings the rival has placed (never which ones). */
  readonly rivalPlaced: number;
  /** Which bells have rung. */
  readonly bells: PerSeat<boolean>;
  /** Steps since the build phase opened, null outside it. */
  readonly buildTicks: number | null;
  /** Steps until the round closes on its own, null outside the build phase. */
  readonly closeIn: number | null;
  /** Only once the round is over: the pattern, both pizzas and who was right. */
  readonly result: {
    readonly pattern: readonly number[];
    readonly pizza: PerSeat<readonly number[]>;
    readonly correct: PerSeat<boolean>;
  } | null;
  readonly winner: Seat | "draw" | null;
}
