import { otherSeat, type Seat } from "../../match/seats";
import { BOARDS, LINES, type SuperState, winningCells } from "./rules";

/** Value of owning a small board by its place on the big grid: the centre, then corners, then edges. */
export const BOARD_WEIGHT: readonly number[] = [20, 15, 20, 15, 30, 15, 20, 15, 20];
export const OPEN_PAIR_WEIGHT = 40;
export const SMALL_PAIR_WEIGHT = 3;
/** The seat to move can win the board it is sent to: the sender gave it away. */
export const GIFT_WEIGHT = 14;
/** The seat to move may play anywhere because it was sent to a decided board. */
export const FREE_WEIGHT = 5;

const bigPairs = (state: SuperState, seat: Seat): number => {
  const rival = otherSeat(seat);
  let pairs = 0;
  for (const line of LINES) {
    const owners = line.map((board) => state.owners[board]);
    if (
      owners.filter((o) => o === seat).length === 2 &&
      owners.filter((o) => o === null).length === 1
    ) {
      pairs += 1;
    } else if (
      owners.filter((o) => o === rival).length === 2 &&
      owners.filter((o) => o === null).length === 1
    ) {
      pairs -= 1;
    }
  }
  return pairs;
};

/**
 * Heuristic value for `seat`: owned boards (weighted by place), open pairs of owned boards, pairs
 * inside undecided small boards, and who gains from the board the mover was sent to.
 */
export const evaluateSuper = (state: SuperState, seat: Seat): number => {
  const rival = otherSeat(seat);
  let value = 0;
  let small = 0;
  for (let board = 0; board < BOARDS; board += 1) {
    const owner = state.owners[board];
    if (owner === seat) value += BOARD_WEIGHT[board] as number;
    else if (owner === rival) value -= BOARD_WEIGHT[board] as number;
    else {
      small += winningCells(state, board, seat).length - winningCells(state, board, rival).length;
    }
  }
  value += OPEN_PAIR_WEIGHT * bigPairs(state, seat) + SMALL_PAIR_WEIGHT * small;
  // The seat to move gains when it can win the forced board, or may play anywhere.
  const mover = state.turn;
  let swing = 0;
  if (state.forced === null) swing = FREE_WEIGHT;
  else if (winningCells(state, state.forced, mover).length > 0) swing = GIFT_WEIGHT;
  return value + (mover === seat ? swing : -swing);
};
