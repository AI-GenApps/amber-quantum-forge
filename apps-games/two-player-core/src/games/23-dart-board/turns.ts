import { otherSeat, type Seat } from "../../match/seats";
import { MAX_ROUNDS, SUDDEN_ATTEMPTS } from "./constants";
import type { DartState, Sudden, Throw } from "./types";

type Winner = DartState["winner"];

/** Both seats have thrown this round: who has won, or null when the match goes on. */
export const decideRound = (
  finished: DartState["finished"],
  remaining: DartState["remaining"],
  round: number,
): Winner => {
  const one = finished.p1;
  const two = finished.p2;
  if (one !== null && two !== null) return one === two ? null : one > two ? "p1" : "p2";
  if (one !== null) return "p1";
  if (two !== null) return "p2";
  if (round < MAX_ROUNDS) return null;
  if (remaining.p1 === remaining.p2) return "draw";
  return remaining.p1 < remaining.p2 ? "p1" : "p2";
};

/** True when both seats finished on equal darts: a sudden death dart each settles it. */
export const needsSudden = (finished: DartState["finished"]): boolean =>
  finished.p1 !== null && finished.p1 === finished.p2;

/** A fresh sudden death attempt. */
export const suddenStart = (attempt: number): Sudden => ({ attempt, dist: { p1: null, p2: null } });

/** After both sudden darts: the seat closer to the bull, else the next attempt, else a draw. */
export const decideSudden = (
  sudden: Sudden,
): { readonly winner: Winner; readonly next: Sudden | null } => {
  const { p1, p2 } = sudden.dist;
  if (p1 !== null && p2 !== null && p1 !== p2) return { winner: p1 < p2 ? "p1" : "p2", next: null };
  if (sudden.attempt >= SUDDEN_ATTEMPTS) return { winner: "draw", next: null };
  return { winner: null, next: suddenStart(sudden.attempt + 1) };
};

/** Points scored by the darts of a turn that was not busted. */
export const turnPoints = (darts: readonly Throw[]): number =>
  darts.reduce((sum, dart) => sum + (dart.bust ? 0 : dart.value), 0);

/** The seat that throws after `seat` within a round: the other seat, or null when the round is over. */
export const seatAfter = (seat: Seat, firstSeat: Seat): Seat | null =>
  seat === firstSeat ? otherSeat(firstSeat) : null;
