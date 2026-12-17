import type { PerSeat, Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { BAGS_PER_SEAT, BOARD_POINTS, HOLE_POINTS, MAX_ROUNDS, WIN_TOTAL } from "./constants";
import type { Bag, BagState, RoundTally } from "./types";

/** The seat that throws first in a round: the first seat in round 1, then alternating. */
export const starterOf = (state: Pick<BagState, "firstSeat">, round: number): Seat =>
  round % 2 === 1 ? state.firstSeat : otherSeat(state.firstSeat);

/** Gross points of a finished round: 3 for a bag in the hole, 1 for a bag still on the board. */
export const grossPoints = (bags: readonly Bag[]): PerSeat<number> => {
  const sum = { p1: 0, p2: 0 };
  for (const bag of bags) sum[bag.seat] += bag.hole ? HOLE_POINTS : BOARD_POINTS;
  return sum;
};

/** Only the net lead counts: the seat with more points scores the difference, the other scores 0. */
export const tallyRound = (bags: readonly Bag[], round: number): RoundTally => {
  const gross = grossPoints(bags);
  const lead = gross.p1 - gross.p2;
  return { round, gross, net: { p1: Math.max(0, lead), p2: Math.max(0, -lead) } };
};

export const bagsLeft = (state: Pick<BagState, "thrown">): PerSeat<number> => ({
  p1: BAGS_PER_SEAT - state.thrown.p1,
  p2: BAGS_PER_SEAT - state.thrown.p2,
});

/**
 * Who has won after round `round` with these totals, or null to play on. A seat on 11 wins when
 * ahead; after round 6 the higher total wins; the tie-break round (7) ends in a draw if level.
 */
export const matchWinner = (totals: PerSeat<number>, round: number): Seat | "draw" | null => {
  const level = totals.p1 === totals.p2;
  const lead: Seat = totals.p1 > totals.p2 ? "p1" : "p2";
  if (!level && (Math.max(totals.p1, totals.p2) >= WIN_TOTAL || round >= MAX_ROUNDS)) return lead;
  return round > MAX_ROUNDS ? "draw" : null;
};
