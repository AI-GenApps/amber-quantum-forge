import type { PerSeat, Seat } from "../../match/seats";

/** The ready beat before an exchange: taps are ignored (0.5 s). */
export const READY_STEPS = 30;
/** The attacker has this long to launch the slap (3 s). */
export const LIVE_STEPS = 180;
/** A slap lands this many steps after the tap (0.2 s). */
export const SLAP_FLIGHT = 12;
/** A dodge holds the hand away this many steps from the tap (0.35 s). */
export const DODGE_HOLD = 21;
/** The result beat (0.9 s). */
export const RESULT_STEPS = 54;
/** First to this many points wins. */
export const TARGET_POINTS = 5;
/** A long game ends after this many exchanges: the leader wins, equal points is a draw. */
export const MAX_EXCHANGES = 40;

export type Phase = "ready" | "live" | "result";
/** How an exchange ended: the slap landed, was dodged, the defender flinched or the attacker froze. */
export type Verdict = "hit" | "miss" | "flinch" | "freeze";

/** One tap per seat: a slap for the attacker, a dodge for the defender. */
export interface PalmAction {
  readonly type: "tap";
}

export interface PalmState {
  /** Fixed steps played in this game. */
  readonly tick: number;
  readonly phase: Phase;
  /** Steps spent in the current phase; in the live phase this is the exchange clock `t`. */
  readonly phaseTick: number;
  /** The seat that slaps in the current exchange; the other seat dodges. */
  readonly attacker: Seat;
  /** 1-based number of the current exchange. */
  readonly exchange: number;
  readonly scores: PerSeat<number>;
  /** The live step on which the slap was tapped, or null. */
  readonly slapAt: number | null;
  /** The live step on which the dodge was tapped, or null. */
  readonly dodgeAt: number | null;
  readonly verdict: Verdict | null;
  /** The seat that scored the last exchange. */
  readonly scorer: Seat | null;
  /** Set once the game is decided; "draw" at the exchange cap with equal points. */
  readonly winner: Seat | "draw" | null;
}

/** What a seat sees. Nothing is hidden: the timer ring and both hands are public. */
export interface PalmView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: Phase;
  readonly role: "attacker" | "defender";
  /** The exchange clock in live steps (0 outside the live phase). */
  readonly t: number;
  /** Share of the 3 s ring left, 1 down to 0. */
  readonly ringLeft: number;
  readonly slapAt: number | null;
  readonly dodgeAt: number | null;
  /** How far the slap is on its way, 0 to 1, or null when none is in flight. */
  readonly flight: number | null;
  /** Whether the defender's hand is away right now. */
  readonly dodgeActive: boolean;
  /** Whether a tap from this seat counts right now. */
  readonly canAct: boolean;
  readonly scores: PerSeat<number>;
  readonly exchange: number;
  readonly verdict: Verdict | null;
  readonly scorer: Seat | null;
  readonly winner: Seat | "draw" | null;
}
