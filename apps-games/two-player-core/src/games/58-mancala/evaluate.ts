import { otherSeat, type Seat } from "../../match/seats";
import { type MancalaState, oppositePit, PITS, rowTotal } from "./rules";

/** Weight of one stone still in your own row (it can still be scored). */
export const ROW_WEIGHT = 0.15;
/** Weight of the most the rival could capture on its next move. */
export const THREAT_WEIGHT = 0.6;

/**
 * The most stones a plain move of `attacker` could take from `seat`'s row: the last stone of a pit
 * lands in an empty pit of the attacker's row facing a stocked pit of `seat`. Laps are ignored.
 */
export const biggestThreat = (state: MancalaState, seat: Seat, attacker: Seat): number => {
  let worst = 0;
  const row = state.pits[attacker];
  for (let pit = 0; pit < PITS; pit += 1) {
    const stones = row[pit] ?? 0;
    const end = pit + stones;
    if (stones === 0 || end >= PITS || (row[end] ?? 0) !== 0) continue;
    worst = Math.max(worst, state.pits[seat][oppositePit(end)] ?? 0);
  }
  return worst;
};

/** Store difference, a little for stones kept in your row, a little against stones the rival can capture. */
export const evaluateMancala = (state: MancalaState, seat: Seat): number => {
  const rival = otherSeat(seat);
  const stores = state.stores[seat] - state.stores[rival];
  const rows = rowTotal(state, seat) - rowTotal(state, rival);
  const threat = biggestThreat(state, seat, rival) - biggestThreat(state, rival, seat);
  return stores + ROW_WEIGHT * rows - THREAT_WEIGHT * threat;
};
