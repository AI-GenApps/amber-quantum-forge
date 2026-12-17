import type { Seat } from "../../match/seats";

export const PICKS = ["rock", "paper", "scissors"] as const;
export type Pick = (typeof PICKS)[number];

/** The only action: lock a choice. Allowed once per throw per seat. */
export interface RpsAction {
  readonly pick: Pick;
}

export const isPick = (value: unknown): value is Pick =>
  typeof value === "string" && (PICKS as readonly string[]).includes(value);

/** What each choice beats: rock breaks scissors, scissors cut paper, paper wraps rock. */
export const BEATS: Readonly<Record<Pick, Pick>> = {
  rock: "scissors",
  scissors: "paper",
  paper: "rock",
};

/** The choice that beats `pick`. */
export const counterOf = (pick: Pick): Pick => PICKS.find((other) => BEATS[other] === pick) as Pick;

export type ThrowResult = Seat | "tie";

/**
 * Settles a throw. A seat that locked nothing before the span closed loses to a seat that did;
 * if neither locked, or both chose the same, the throw is a tie and is thrown again.
 */
export const judge = (p1: Pick | null, p2: Pick | null): ThrowResult => {
  if (p1 === null && p2 === null) return "tie";
  if (p1 === null) return "p2";
  if (p2 === null) return "p1";
  if (p1 === p2) return "tie";
  return BEATS[p1] === p2 ? "p1" : "p2";
};

/** Three shake beats of 0.7 s: 126 fixed steps in which a seat may lock a choice. */
export const BEAT_TICKS = 42;
export const BEATS_PER_THROW = 3;
export const PICK_TICKS = BEAT_TICKS * BEATS_PER_THROW;
/** Both choices stay on show for 1.2 s before the throw is settled. */
export const REVEAL_TICKS = 72;
