import {
  BISHOP,
  type Color,
  KING,
  KNIGHT,
  makePiece,
  PAWN,
  type Piece,
  QUEEN,
  ROOK,
} from "@web-games/chess-core";

/** What a tap on a square does while rebuilding: drop a piece or erase. */
export type Tool = { readonly kind: "piece"; readonly piece: Piece } | { readonly kind: "erase" };

const SQUARES = 64;

export type Squares = readonly Piece[];

export const emptyBoard = (): Squares => new Array<Piece>(SQUARES).fill(0);

export const countPlaced = (board: Squares): number => board.filter((piece) => piece !== 0).length;

export const applyTool = (board: Squares, square: number, tool: Tool): Squares => {
  if (square < 0 || square >= SQUARES) return board;
  const next = tool.kind === "erase" ? 0 : tool.piece;
  if (board[square] === next) return board;
  const copy = [...board];
  copy[square] = next;
  return copy;
};

export const toolsEqual = (a: Tool | null, b: Tool): boolean =>
  a !== null &&
  (a.kind === "erase" ? b.kind === "erase" : b.kind === "piece" && a.piece === b.piece);

/** Piece types the palette offers, king first (the order players expect). */
const PALETTE_TYPES = [KING, QUEEN, ROOK, BISHOP, KNIGHT, PAWN] as const;

export const paletteFor = (color: Color): readonly Piece[] =>
  PALETTE_TYPES.map((type) => makePiece(color, type));
