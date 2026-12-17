import type { PerSeat, Seat } from "../../match/seats";

/** The only action: swing the blade. */
export interface SlashAction {
  readonly type: "slash";
}

export const FRUITS = ["kiwi-half", "lemon", "cherry-pair", "pear"] as const;
export const DECOYS = ["rock", "boot", "urchin", "teapot"] as const;
export type Fruit = (typeof FRUITS)[number];
export type Decoy = (typeof DECOYS)[number];

/** What the centre medallion shows. Public: both seats see the same icon. */
export interface Icon {
  readonly kind: "fruit" | "decoy";
  readonly name: Fruit | Decoy;
}

/** A blank gap, an icon showing, or the short beat after a fruit was sliced. */
export type SlashPhase = "gap" | "icon" | "sliced";

export interface SlashState {
  readonly tick: number;
  readonly phase: SlashPhase;
  /** Steps spent in this phase. */
  readonly age: number;
  /** Steps the current gap lasts (secret until it ends). */
  readonly gapLength: number;
  /** The icon showing now (in the "icon" phase) or just sliced (in the "sliced" phase). */
  readonly icon: Icon | null;
  /** Icons shown so far; the next icon gets this number. */
  readonly shown: number;
  readonly scores: PerSeat<number>;
  /** Steps of lockout left per seat after a false tap. */
  readonly locks: PerSeat<number>;
  /**
   * Seats that tapped the fruit showing since the last step. Settled in the next `step`, so two taps
   * on the same step are a tie broken by a seeded coin, not by which input was read first.
   */
  readonly claims: PerSeat<boolean>;
  /** Who sliced the last fruit, while the beat lasts. */
  readonly slicedBy: Seat | null;
  /** False taps per seat so far (for the red cross). */
  readonly faults: PerSeat<number>;
  readonly winner: Seat | null;
}

/** What a seat sees: the icon while it shows, never the next icon or the next gap length. */
export interface SlashView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: SlashPhase;
  readonly icon: Icon | null;
  readonly iconAge: number | null;
  /** Icons shown so far; a new number is a new icon. */
  readonly shown: number;
  readonly scores: PerSeat<number>;
  /** Steps of lockout left for this seat. */
  readonly lock: number;
  readonly faults: PerSeat<number>;
  readonly slicedBy: Seat | null;
  readonly winner: Seat | null;
}
