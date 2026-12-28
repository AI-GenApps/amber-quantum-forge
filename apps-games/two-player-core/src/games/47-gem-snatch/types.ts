import type { ReactionRound } from "../../kits/reaction";
import type { PerSeat, Seat } from "../../match/seats";

/** The only action: grab the gem. */
export interface GemAction {
  readonly type: "grab";
}

export type GemVerdict = "grab" | "false-start" | "void";

export interface GemState {
  readonly tick: number;
  /** The reaction kit's round: waiting, cued (lid open) or decided. Its times are steps. */
  readonly round: ReactionRound;
  /** Start steps of the decoy flickers in this wait. Secret: only the lid shows them. */
  readonly flickers: readonly number[];
  /** Seats that pressed before the cue since the last step. Settled in the next `step`. */
  readonly early: PerSeat<boolean>;
  /**
   * Seats that grabbed after the lid opened since the last step. Settled in the next `step`, so two
   * grabs on the same step are a tie broken by a seeded coin, not by which input was read first.
   */
  readonly grabbed: PerSeat<boolean>;
  /** How many waits were armed so far this round (1 at the start, one more per void). */
  readonly arms: number;
  /** How the last wait ended: a grab, a false start, or a void that re-armed. */
  readonly verdict: GemVerdict | null;
  /** Grab points this round: one for the winner of the grab. */
  readonly grabs: PerSeat<number>;
  readonly winner: Seat | null;
}

export type GemPhase = "waiting" | "cued" | "decided";

/** What a seat sees: the lid, the flicker and the result. Never how long the wait is. */
export interface GemView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: GemPhase;
  readonly lid: "closed" | "open";
  /** True while a decoy flicker is showing. */
  readonly flicker: boolean;
  /** Decoy flickers shown so far in this wait; a new number is a new flicker. */
  readonly flickerCount: number;
  /** Which wait this is (1 at the start, one more after each void). */
  readonly arms: number;
  /** Steps since the lid opened, or null while it is closed. */
  readonly cueAge: number | null;
  readonly verdict: GemVerdict | null;
  readonly grabs: PerSeat<number>;
  readonly winner: Seat | null;
}
