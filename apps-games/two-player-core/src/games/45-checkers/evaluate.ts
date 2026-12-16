import type { Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { columnOf, linkOf, ROWS, rowOf, SQUARES } from "./geometry";
import { type CheckersState, crownRow, isKing, type Piece, seatOfPiece } from "./rules";

export const MAN_VALUE = 100;
export const KING_VALUE = 160;
export const ADVANCE_BONUS = 3;
export const CENTRE_BONUS = 4;
export const BACK_ROW_BONUS = 6;
export const MOBILITY_BONUS = 2;
export const HANGING_PENALTY = 12;
/** The back-row guard only counts while few kings are on the board. */
export const GUARD_UNTIL_KINGS = 2;

const KING_DIRECTIONS: readonly number[] = [0, 1, 2, 3];
const FORWARD: Readonly<Record<Seat, readonly number[]>> = { p1: [0, 1], p2: [2, 3] };

const isCentre = (square: number): boolean => {
  const row = rowOf(square);
  const column = columnOf(square);
  return row >= 2 && row <= 5 && column >= 2 && column <= 5;
};

const hung = new Uint8Array(SQUARES);

/** Pieces of `seat` that a rival piece could jump right now (each counted once). */
const hangingCount = (squares: readonly Piece[], seat: Seat): number => {
  hung.fill(0);
  let count = 0;
  for (let square = 0; square < SQUARES; square += 1) {
    const piece = squares[square] as Piece;
    if (seatOfPiece(piece) !== otherSeat(seat)) continue;
    for (const direction of isKing(piece) ? KING_DIRECTIONS : FORWARD[otherSeat(seat)]) {
      const link = linkOf(square, direction);
      if (link.jump < 0 || squares[link.jump] !== 0 || hung[link.step]) continue;
      if (seatOfPiece(squares[link.step] as Piece) === seat) {
        hung[link.step] = 1;
        count += 1;
      }
    }
  }
  return count;
};

/** Free squares the piece on `square` could step to. */
const stepCount = (squares: readonly Piece[], square: number): number => {
  const piece = squares[square] as Piece;
  let count = 0;
  for (const direction of isKing(piece) ? KING_DIRECTIONS : FORWARD[seatOfPiece(piece) as Seat]) {
    const link = linkOf(square, direction);
    if (link.step >= 0 && squares[link.step] === 0) count += 1;
  }
  return count;
};

/** What `seat` has: material, advancement, centre, back-row guard, mobility, minus hanging pieces. */
export const sideValue = (state: CheckersState, seat: Seat): number => {
  const { squares } = state;
  const kings = squares.filter((piece) => isKing(piece)).length;
  const home = ROWS - 1 - crownRow(seat);
  let value = 0;
  for (let square = 0; square < SQUARES; square += 1) {
    const piece = squares[square] as Piece;
    if (seatOfPiece(piece) !== seat) continue;
    if (isKing(piece)) {
      value += KING_VALUE;
    } else {
      const advanced = Math.abs(rowOf(square) - home);
      value += MAN_VALUE + ADVANCE_BONUS * advanced;
      if (kings <= GUARD_UNTIL_KINGS && rowOf(square) === home) {
        value += BACK_ROW_BONUS;
      }
    }
    if (isCentre(square)) value += CENTRE_BONUS;
    value += MOBILITY_BONUS * stepCount(squares, square);
  }
  return value - HANGING_PENALTY * hangingCount(squares, seat);
};

/** Heuristic value of an unfinished position for `seat` (larger is better, far below a win). */
export const evaluateCheckers = (state: CheckersState, seat: Seat): number =>
  sideValue(state, seat) - sideValue(state, otherSeat(seat));
