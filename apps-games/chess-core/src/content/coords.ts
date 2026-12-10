import { legalMoves } from "../movegen";
import { type Move, parseSquare, type Position, squareName } from "../types";

const PROMOTION_LETTERS = "nbrq";

export const coordinate = (move: Move): string => {
  const promotion = move.promotion ? PROMOTION_LETTERS.charAt(move.promotion - 2) : "";
  return `${squareName(move.from)}${squareName(move.to)}${promotion}`;
};

export const moveFromCoordinate = (position: Position, text: string): Move | null => {
  const from = parseSquare(text.slice(0, 2));
  const to = parseSquare(text.slice(2, 4));
  if (from === null || to === null) return null;
  const letter = text.slice(4, 5);
  const promotion = letter === "" ? 0 : PROMOTION_LETTERS.indexOf(letter) + 2;
  if (letter !== "" && promotion < 2) return null;
  return (
    legalMoves(position).find(
      (move) => move.from === from && move.to === to && move.promotion === promotion,
    ) ?? null
  );
};
