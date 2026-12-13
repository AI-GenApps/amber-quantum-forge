import { type Color, type Move, type Position, WHITE } from "./types";

export interface CastleSquares {
  readonly kingFrom: number;
  readonly kingTo: number;
  readonly rookFrom: number;
  readonly rookTo: number;
}

export const castleIndex = (color: number, kingSide: boolean): number =>
  color * 2 + (kingSide ? 0 : 1);

export const STANDARD_ROOKS: readonly number[] = [7, 0, 63, 56];

export const isKingSideCastle = (move: Move): boolean => move.to > move.from;

export const castleSquares = (position: Position, move: Move, color: Color): CastleSquares => {
  const kingSide = isKingSideCastle(move);
  const base = color === WHITE ? 0 : 56;
  return {
    kingFrom: move.from,
    kingTo: base + (kingSide ? 6 : 2),
    rookFrom: position.rooks[castleIndex(color, kingSide)] ?? -1,
    rookTo: base + (kingSide ? 5 : 3),
  };
};
