import { otherSeat, type Seat } from "../../match/seats";
import { type BackgammonMove, type Board, CHECKERS, type MoveSource, POINTS } from "./types";

/** Red (seat 1) walks down the indices, Blue (seat 2) up. */
export const direction = (seat: Seat): 1 | -1 => (seat === "p1" ? -1 : 1);

/** Checkers `seat` has on point `index`. */
export const ownAt = (board: Board, seat: Seat, index: number): number => {
  const value = board.points[index] ?? 0;
  return seat === "p1" ? Math.max(0, value) : Math.max(0, -value);
};

export const initialBoard = (): Board => {
  const points = Array.from({ length: POINTS }, () => 0);
  // Red; Blue is the mirror image with the opposite sign.
  const red: readonly (readonly [number, number])[] = [
    [23, 2],
    [12, 5],
    [7, 3],
    [5, 5],
  ];
  for (const [index, count] of red) {
    points[index] = count;
    points[POINTS - 1 - index] = -count;
  }
  return { points, bar: { p1: 0, p2: 0 }, off: { p1: 0, p2: 0 } };
};

/** The point a checker lands on, or null when the move would leave the board (a bear-off). */
export const destination = (seat: Seat, from: MoveSource, die: number): number | null => {
  if (from === "bar") return seat === "p1" ? POINTS - die : die - 1;
  const to = from + direction(seat) * die;
  return to < 0 || to >= POINTS ? null : to;
};

/** True when every checker still in play sits in the home board. */
export const allHome = (board: Board, seat: Seat): boolean => {
  if (board.bar[seat] > 0) return false;
  for (let i = 0; i < POINTS; i += 1) {
    const outside = seat === "p1" ? i > 5 : i < 18;
    if (outside && ownAt(board, seat, i) > 0) return false;
  }
  return true;
};

/** True when a checker of `seat` stands farther from home than point `from`. */
const hasFartherChecker = (board: Board, seat: Seat, from: number): boolean => {
  for (let i = 0; i < POINTS; i += 1) {
    const farther = seat === "p1" ? i > from : i < from;
    if (farther && ownAt(board, seat, i) > 0) return true;
  }
  return false;
};

/** Whether one checker may move `die` pips from `from` right now (before the must-use-both rules). */
export const canMoveSingle = (board: Board, seat: Seat, from: MoveSource, die: number): boolean => {
  if (!Number.isInteger(die) || die < 1 || die > 6) return false;
  if (from === "bar") {
    if (board.bar[seat] === 0) return false;
  } else {
    if (!Number.isInteger(from) || from < 0 || from >= POINTS) return false;
    if (board.bar[seat] > 0 || ownAt(board, seat, from) === 0) return false;
  }
  const to = destination(seat, from, die);
  if (to !== null) return ownAt(board, otherSeat(seat), to) < 2;
  if (from === "bar" || !allHome(board, seat)) return false;
  const needed = seat === "p1" ? from + 1 : POINTS - from;
  return die === needed || (die > needed && !hasFartherChecker(board, seat, from));
};

/** The board after one checker moves; a lone rival checker on the landing point goes to the bar. */
export const applySingle = (board: Board, seat: Seat, move: BackgammonMove): Board => {
  const rival = otherSeat(seat);
  const sign = seat === "p1" ? 1 : -1;
  const points = [...board.points];
  const bar = { ...board.bar };
  const off = { ...board.off };
  if (move.from === "bar") bar[seat] -= 1;
  else points[move.from] = (points[move.from] ?? 0) - sign;
  const to = destination(seat, move.from, move.die);
  if (to === null) {
    off[seat] += 1;
  } else {
    if (ownAt(board, rival, to) === 1) {
      points[to] = 0;
      bar[rival] += 1;
    }
    points[to] = (points[to] ?? 0) + sign;
  }
  return { points, bar, off };
};

/** Every (source, die) a single checker could play now, one entry per source and distinct die. */
export const singleMoves = (
  board: Board,
  seat: Seat,
  dice: readonly number[],
): BackgammonMove[] => {
  const sources: MoveSource[] = board.bar[seat] > 0 ? ["bar"] : [];
  if (board.bar[seat] === 0) {
    for (let i = 0; i < POINTS; i += 1) if (ownAt(board, seat, i) > 0) sources.push(i);
  }
  const result: BackgammonMove[] = [];
  for (const die of new Set(dice)) {
    for (const from of sources)
      if (canMoveSingle(board, seat, from, die)) result.push({ from, die });
  }
  return result;
};

/** Pips a seat still has to travel; a checker on the bar counts 25. */
export const pipCount = (board: Board, seat: Seat): number => {
  let pips = board.bar[seat] * 25;
  for (let i = 0; i < POINTS; i += 1) {
    pips += ownAt(board, seat, i) * (seat === "p1" ? i + 1 : POINTS - i);
  }
  return pips;
};

/** A compact unique key for a board: one character per point plus the bars and the off trays. */
export const boardKey = (board: Board): string => {
  let key = "";
  for (let i = 0; i < POINTS; i += 1) key += String.fromCharCode(48 + (board.points[i] ?? 0));
  return (
    key +
    String.fromCharCode(48 + board.bar.p1, 48 + board.bar.p2, 48 + board.off.p1, 48 + board.off.p2)
  );
};

/** Checkers that are neither borne off nor placed: used by tests to check conservation. */
export const checkersOf = (board: Board, seat: Seat): number => {
  let total = board.bar[seat] + board.off[seat];
  for (let i = 0; i < POINTS; i += 1) total += ownAt(board, seat, i);
  return total;
};

export const isComplete = (board: Board, seat: Seat): boolean => board.off[seat] >= CHECKERS;
