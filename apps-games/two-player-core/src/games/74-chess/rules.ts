import {
  clonePosition,
  createPosition,
  type GameStatus,
  gameStatus,
  legalMoves,
  type Move,
  MoveFlag,
  makeMove,
  PAWN,
  type Position,
  pieceAt,
  pieceType,
  repetitionKey,
  WHITE,
} from "@web-games/chess-core";
import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";

export interface ChessState extends GridState {
  /** The seat that plays White (the first seat). Red is White, Blue is Black. */
  readonly white: Seat;
  /** The chess-core position. Its arrays are mutable, so it is never changed after it is stored. */
  readonly position: Position;
  /** Legal moves in the position, for the seat to move. Empty once the round is over. */
  readonly legal: readonly Move[];
  /** Repetition key of every position since the start, the start included. */
  readonly keys: readonly string[];
  /** Position hashes since the start, the start included; the bot reads them to see repetition. */
  readonly hashes: readonly number[];
  readonly status: GameStatus;
  readonly last: Move | null;
  /** Piece types each seat has captured, in order, for the trays. */
  readonly captured: PerSeat<readonly number[]>;
  readonly winner: Seat | "draw" | null;
}

/**
 * Core action, in chess-core numbering: squares 0 to 63 (a1 = 0, h1 = 7, a8 = 56), and
 * `promotion` 0 for no promotion or 2 knight, 3 bishop, 4 rook, 5 queen.
 */
export interface ChessAction {
  readonly from: number;
  readonly to: number;
  readonly promotion: number;
}

export const seatOfColor = (state: Pick<ChessState, "white">, color: number): Seat =>
  color === WHITE ? state.white : otherSeat(state.white);

const settle = (
  white: Seat,
  position: Position,
  keys: readonly string[],
): Pick<ChessState, "legal" | "status" | "winner" | "turn"> => {
  const key = keys[keys.length - 1] as string;
  const status = gameStatus(position, keys.filter((other) => other === key).length);
  const turn = seatOfColor({ white }, position.turn);
  if (status.kind === "checkmate") {
    return { legal: [], status, winner: seatOfColor({ white }, status.winner), turn };
  }
  if (status.kind === "stalemate" || status.kind === "draw") {
    return { legal: [], status, winner: "draw", turn };
  }
  return { legal: legalMoves(clonePosition(position)), status, winner: null, turn };
};

/** A state for `position` with `white` playing White; `keys` and `hashes` default to the position alone. */
export const fromPosition = (
  position: Position,
  white: Seat,
  history?: { readonly keys: readonly string[]; readonly hashes: readonly number[] },
): ChessState => {
  const keys = history?.keys ?? [repetitionKey(position)];
  return {
    white,
    position,
    keys,
    hashes: history?.hashes ?? [position.hash],
    last: null,
    captured: { p1: [], p2: [] },
    ...settle(white, position, keys),
  };
};

export const initialState = (firstSeat: Seat): ChessState =>
  fromPosition(createPosition(), firstSeat);

export const actionOf = (move: Move): ChessAction => ({
  from: move.from,
  to: move.to,
  promotion: move.promotion,
});

export const findMove = (state: ChessState, action: ChessAction): Move | undefined =>
  state.legal.find(
    (move) =>
      move.from === action.from && move.to === action.to && move.promotion === action.promotion,
  );

/** Plays a move. A capture is added to the mover's tray; the round ends on mate or a draw. */
export const play = (state: ChessState, seat: Seat, action: ChessAction): ChessState => {
  const move = state.turn === seat ? findMove(state, action) : undefined;
  if (move === undefined) {
    throw new RangeError(
      `chess: ${seat} cannot play ${JSON.stringify(action)} now (not a legal move)`,
    );
  }
  const position = clonePosition(state.position);
  const victim =
    move.flags & MoveFlag.EnPassant ? PAWN : pieceType(pieceAt(state.position.board, move.to));
  makeMove(position, move);
  const keys = [...state.keys, repetitionKey(position)];
  const hashes = [...state.hashes, position.hash];
  return {
    ...state,
    position,
    keys,
    hashes,
    last: move,
    captured:
      victim === 0
        ? state.captured
        : { ...state.captured, [seat]: [...state.captured[seat], victim] },
    ...settle(state.white, position, keys),
  };
};

const isSquare = (value: unknown): boolean =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < 64;

export const moveKey = (action: ChessAction): string =>
  isSquare(action?.from) && isSquare(action?.to) && Number.isInteger(action?.promotion)
    ? `${action.from}-${action.to}-${action.promotion}`
    : "invalid";

export const chessSpec: Pick<
  GridGameSpec<ChessState, ChessAction>,
  "id" | "match" | "init" | "legalActions" | "play" | "result" | "actionKey"
> = {
  id: "74-chess",
  match: { pointsToWin: 1, maxRounds: 1 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) => (state.turn === seat ? state.legal.map(actionOf) : []),
  play,
  result: (state) => state.winner,
  actionKey: moveKey,
};
