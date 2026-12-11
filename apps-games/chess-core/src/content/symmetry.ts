import { BLACK, type Color, type Move, WHITE } from "../types";
import type { Puzzle, Symmetry } from "./types";

const flipsFiles = (symmetry: Symmetry): boolean => symmetry === "mirror" || symmetry === "both";
const flipsRanks = (symmetry: Symmetry): boolean => symmetry === "swap" || symmetry === "both";

export const transformSquare = (square: number, symmetry: Symmetry): number => {
  let result = square;
  if (flipsFiles(symmetry)) result ^= 7;
  if (flipsRanks(symmetry)) result ^= 56;
  return result;
};

export const transformMove = (move: Move, symmetry: Symmetry): Move => ({
  from: transformSquare(move.from, symmetry),
  to: transformSquare(move.to, symmetry),
  promotion: move.promotion,
  flags: move.flags,
});

export const transformSide = (side: Color, symmetry: Symmetry): Color =>
  flipsRanks(symmetry) ? (side === WHITE ? BLACK : WHITE) : side;

const swapCase = (text: string): string =>
  text
    .split("")
    .map((char) => (char === char.toLowerCase() ? char.toUpperCase() : char.toLowerCase()))
    .join("");

export const transformFen = (fen: string, symmetry: Symmetry): string => {
  const [placement = "", turn = "w", castling = "-", ep = "-", halfmove = "0", fullmove = "1"] =
    fen.split(" ");
  if (castling !== "-") throw new RangeError("puzzle positions carry no castling rights");
  let ranks = placement.split("/");
  if (flipsFiles(symmetry)) ranks = ranks.map((rank) => rank.split("").reverse().join(""));
  let nextTurn = turn;
  if (flipsRanks(symmetry)) {
    ranks = ranks.reverse().map(swapCase);
    nextTurn = turn === "w" ? "b" : "w";
  }
  let nextEp = ep;
  if (ep !== "-") {
    const file = flipsFiles(symmetry) ? String.fromCharCode(97 + 104 - ep.charCodeAt(0)) : ep[0];
    const rank = flipsRanks(symmetry) ? String(9 - Number(ep[1])) : ep[1];
    nextEp = `${file}${rank}`;
  }
  return `${ranks.join("/")} ${nextTurn} - ${nextEp} ${halfmove} ${fullmove}`;
};

export const mirrorFiles = (fen: string): string => transformFen(fen, "mirror");
export const swapColours = (fen: string): string => transformFen(fen, "swap");
export const both = (fen: string): string => transformFen(fen, "both");

export const transformCoordinate = (text: string, symmetry: Symmetry): string => {
  const square = (name: string): string => {
    const index = (name.charCodeAt(1) - 49) * 8 + (name.charCodeAt(0) - 97);
    const mapped = transformSquare(index, symmetry);
    return `${String.fromCharCode(97 + (mapped & 7))}${(mapped >> 3) + 1}`;
  };
  return `${square(text.slice(0, 2))}${square(text.slice(2, 4))}${text.slice(4)}`;
};

export const variantPuzzle = (puzzle: Puzzle, symmetry: Symmetry): Puzzle => {
  if (symmetry === "identity") return puzzle;
  const base = {
    ...puzzle,
    fen: transformFen(puzzle.fen, symmetry),
    side: transformSide(puzzle.side, symmetry),
    solution: puzzle.solution.map((move) => transformCoordinate(move, symmetry)),
  };
  if (!puzzle.alternates) return base;
  return {
    ...base,
    alternates: puzzle.alternates.map((move) => transformCoordinate(move, symmetry)),
  };
};
