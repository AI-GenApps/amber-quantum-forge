import { otherSeat, type Seat } from "../../match/seats";
import { direction, ownAt, pipCount } from "./board";
import { type Board, POINTS } from "./types";

/** The 21 distinct rolls of two dice, each with how many of the 36 outcomes it stands for. */
export const ROLLS: readonly {
  readonly dice: readonly [number, number];
  readonly weight: number;
}[] = (() => {
  const rolls: { dice: readonly [number, number]; weight: number }[] = [];
  for (let a = 1; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) rolls.push({ dice: [a, b], weight: a === b ? 1 : 2 });
  }
  return rolls;
})();

/** Whether a rival checker `pips` away reaches the target with this roll, stepping only on open points. */
const reaches = (
  open: (offset: number) => boolean,
  pips: number,
  dice: readonly [number, number],
): boolean => {
  const [a, b] = dice;
  if (a === b) {
    if (pips % a !== 0 || pips / a > 4) return false;
    for (let step = 1; step < pips / a; step += 1) if (!open(step * a)) return false;
    return true;
  }
  return pips === a || pips === b || (pips === a + b && (open(a) || open(b)));
};

/** Of the 36 outcomes of two dice, how many let the rival hit a lone checker of `victim` on `index`. */
export const shotsAt = (board: Board, victim: Seat, index: number): number => {
  const rival = otherSeat(victim);
  const step = direction(rival);
  const entering = board.bar[rival] > 0;
  // Pips from each rival checker that stands behind the target to the target.
  const distances: number[] = [];
  if (!entering) {
    for (let from = 0; from < POINTS; from += 1) {
      const pips = (index - from) * step;
      if (pips >= 1 && ownAt(board, rival, from) > 0) distances.push(pips);
    }
  }
  const entry = rival === "p1" ? POINTS - index : index + 1;
  let shots = 0;
  for (const { dice, weight } of ROLLS) {
    if (entering) {
      if (dice[0] === entry || dice[1] === entry) shots += weight;
      continue;
    }
    for (const pips of distances) {
      const open = (offset: number): boolean =>
        ownAt(board, victim, index - step * (pips - offset)) < 2;
      if (reaches(open, pips, dice)) {
        shots += weight;
        break;
      }
    }
  }
  return shots;
};

/** Pips a seat loses when its checker on `index` is sent to the bar. */
const hitLoss = (seat: Seat, index: number): number =>
  25 - (seat === "p1" ? index + 1 : POINTS - index);

const inHome = (seat: Seat, index: number): boolean => (seat === "p1" ? index <= 5 : index >= 18);

/** One seat's standing: fewer pips, nobody on the bar, safe blots, made points and a run of them. */
const standing = (board: Board, seat: Seat): number => {
  let total = -pipCount(board, seat) - 6 * board.bar[seat] + 3 * board.off[seat];
  let run = 0;
  let longest = 0;
  for (let i = 0; i < POINTS; i += 1) {
    const count = ownAt(board, seat, i);
    if (count === 1) {
      total -= (shotsAt(board, seat, i) / 36) * (hitLoss(seat, i) + 12);
    }
    if (count >= 2) {
      run += 1;
      longest = Math.max(longest, run);
      if (inHome(seat, i)) total += 4;
    } else {
      run = 0;
    }
  }
  return total + (longest >= 2 ? 3 * longest : 0);
};

/** Position value for `seat`; zero-sum, so the rival's best reply is simply the lowest value. */
export const evaluate = (board: Board, seat: Seat): number =>
  standing(board, seat) - standing(board, otherSeat(seat));
