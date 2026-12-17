import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";

/**
 * One reaction round as plain data: wait for a random time, show the cue, the first valid press
 * wins. A press before the cue is a false start. Time is any steady number (a step count in a
 * game core, milliseconds from a clock in a view); every function takes `now` explicitly, so the
 * round is a pure function of its inputs.
 */
export type ReactionPhase = "idle" | "waiting" | "cued" | "decided";

/** What happens to a seat that presses before the cue. */
export type FalseStartRule =
  /** The other seat wins the round at once. */
  | { readonly kind: "forfeit" }
  /** The seat is locked out for this long and may press again afterwards. */
  | { readonly kind: "lockout"; readonly duration: number };

export interface ReactionConfig {
  readonly falseStart: FalseStartRule;
  /** If nobody has pressed this long after the cue, the round is void. Omit to wait forever. */
  readonly cueTimeout?: number;
}

export const DEFAULT_REACTION_CONFIG: ReactionConfig = { falseStart: { kind: "forfeit" } };

export type ReactionVerdict =
  /** `winner` pressed first after the cue. */
  | "reaction"
  /** The other seat pressed early under the forfeit rule. */
  | "false-start"
  /** Both seats pressed early (forfeit rule), or nobody pressed in time. */
  | "void";

export interface ReactionRound {
  readonly phase: ReactionPhase;
  /** When the round was armed. */
  readonly armedAt: number;
  /** When the cue shows (or showed). */
  readonly cueAt: number;
  /** Per seat: how long after the cue it pressed, or null. */
  readonly reaction: PerSeat<number | null>;
  /** Per seat: has it pressed early this round? */
  readonly falseStarts: PerSeat<number>;
  /** Per seat: presses are ignored until this time (lockout rule). */
  readonly lockedUntil: PerSeat<number>;
  readonly winner: Seat | null;
  readonly verdict: ReactionVerdict | null;
}

const both = <T>(value: T): PerSeat<T> => ({ p1: value, p2: value });

export const idleRound = (): ReactionRound => ({
  phase: "idle",
  armedAt: 0,
  cueAt: 0,
  reaction: both(null),
  falseStarts: both(0),
  lockedUntil: both(Number.NEGATIVE_INFINITY),
  winner: null,
  verdict: null,
});

/** Starts waiting at `now`; the cue shows `delay` later. */
export const armRound = (now: number, delay: number): ReactionRound => {
  if (!(delay >= 0)) throw new Error(`armRound: delay must not be negative, got ${delay}`);
  return { ...idleRound(), phase: "waiting", armedAt: now, cueAt: now + delay };
};

/** Moves the round on with time: shows the cue when it is due and voids a round nobody answers. */
export const advanceRound = (
  round: ReactionRound,
  now: number,
  config: ReactionConfig = DEFAULT_REACTION_CONFIG,
): ReactionRound => {
  if (round.phase === "waiting" && now >= round.cueAt) {
    return advanceRound({ ...round, phase: "cued" }, now, config);
  }
  if (
    round.phase === "cued" &&
    config.cueTimeout !== undefined &&
    now >= round.cueAt + config.cueTimeout
  ) {
    return { ...round, phase: "decided", winner: null, verdict: "void" };
  }
  return round;
};

export interface PressResult {
  readonly round: ReactionRound;
  /** What the press was: a valid answer, a false start, or nothing (ignored). */
  readonly kind: "hit" | "false-start" | "ignored";
}

const withSeat = <T>(map: PerSeat<T>, seat: Seat, value: T): PerSeat<T> => ({
  ...map,
  [seat]: value,
});

/** A seat presses at `now`. Presses outside a live round, or while locked out, are ignored. */
export const pressRound = (
  round: ReactionRound,
  seat: Seat,
  now: number,
  config: ReactionConfig = DEFAULT_REACTION_CONFIG,
): PressResult => {
  const current = advanceRound(round, now, config);
  const ignored = (): PressResult => ({ round: current, kind: "ignored" });
  if (current.phase === "idle" || current.phase === "decided") return ignored();
  if (now < current.lockedUntil[seat]) return ignored();

  if (current.phase === "cued") {
    const reaction = withSeat(current.reaction, seat, now - current.cueAt);
    return {
      kind: "hit",
      round: { ...current, reaction, phase: "decided", winner: seat, verdict: "reaction" },
    };
  }

  // Waiting: the cue has not shown yet, so this is a false start.
  const falseStarts = withSeat(current.falseStarts, seat, current.falseStarts[seat] + 1);
  if (config.falseStart.kind === "lockout") {
    const lockedUntil = withSeat(current.lockedUntil, seat, now + config.falseStart.duration);
    return { kind: "false-start", round: { ...current, falseStarts, lockedUntil } };
  }
  const other = otherSeat(seat);
  const rival = falseStarts[other] > 0;
  return {
    kind: "false-start",
    round: {
      ...current,
      falseStarts,
      phase: "decided",
      winner: rival ? null : other,
      verdict: rival ? "void" : "false-start",
    },
  };
};

/** Seats that have pressed early at least once. */
export const falseStarters = (round: ReactionRound): readonly Seat[] =>
  SEATS.filter((seat) => round.falseStarts[seat] > 0);

/** Time until the cue, never below zero; zero once it has shown. */
export const timeToCue = (round: ReactionRound, now: number): number =>
  round.phase === "waiting" ? Math.max(0, round.cueAt - now) : 0;
