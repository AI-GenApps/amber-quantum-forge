import {
  BLACK,
  type Color,
  isCheck,
  legalMoves,
  type Move,
  makeMove,
  moveFromCoordinate,
  type Position,
  parseFen,
  parseSquare,
  type Square,
  WHITE,
} from "@web-games/chess-core";
import type { OnlineMatch } from "./match-state";
import type { PendingMove } from "./session-types";
import type { WireColor } from "./wire";

export interface BoardSquares {
  readonly from: Square;
  readonly to: Square;
}

export interface OnlineBoard {
  readonly position: Position;
  readonly legal: readonly Move[];
  readonly lastMove: BoardSquares | null;
  readonly checkSquare: Square | null;
}

export const colorNumber = (color: WireColor): Color => (color === "white" ? WHITE : BLACK);

/** The two squares of a coordinate move such as `e2e4` or `e7e8q`. */
export const squaresOf = (uci: string): BoardSquares | null => {
  const from = parseSquare(uci.slice(0, 2));
  const to = parseSquare(uci.slice(2, 4));
  return from === null || to === null ? null : { from, to };
};

/**
 * What to draw: the server's position, with the player's own unconfirmed move already on it
 * (the rollback is simply that move disappearing when the server refuses it). Legal moves are
 * only for the board's input; the server re-checks every move.
 */
export const boardFor = (
  match: OnlineMatch,
  pending: PendingMove | null,
  canMove: boolean,
): OnlineBoard | null => {
  const parsed = parseFen(match.fen);
  if (!parsed.ok) return null;
  const { position } = parsed;
  let lastUci = match.moves.at(-1) ?? null;
  if (pending !== null) {
    const move = moveFromCoordinate(position, pending.uci);
    if (move !== null) {
      makeMove(position, move);
      lastUci = pending.uci;
    }
  }
  return {
    position,
    legal: canMove && pending === null ? legalMoves(position) : [],
    lastMove: lastUci === null ? null : squaresOf(lastUci),
    checkSquare:
      match.status === "active" && pending === null && isCheck(position)
        ? (position.kings[position.turn] ?? null)
        : null,
  };
};
