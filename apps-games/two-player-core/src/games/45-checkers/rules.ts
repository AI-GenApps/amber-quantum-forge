import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";
import { jumpedSquare, linkOf, ROWS, rowOf, SQUARES } from "./geometry";

/**
 * Checkers (English draughts): 8 by 8, 12 pieces each, forced capture, one-step kings.
 * A square holds 0 (empty), or a piece: 1 seat 1 man, 2 seat 1 king, 3 seat 2 man, 4 seat 2 king.
 */
export type Piece = 0 | 1 | 2 | 3 | 4;

/** Core action: one hop, a step or one jump, between dark squares 0 to 31. */
export interface CheckersAction {
  readonly from: number;
  readonly to: number;
}

export interface CheckersState extends GridState {
  readonly squares: readonly Piece[];
  /** While a jump chain is under way: the square of the piece that must keep jumping. */
  readonly chain: number | null;
  readonly winner: Seat | "draw" | null;
  /** Moves (whole turns) since the last capture or man move; 80 ends the round as a draw. */
  readonly quiet: number;
  /** Hops played so far, for the deterministic win preference in the search. */
  readonly plies: number;
  /** The last hop, with the square it captured (or -1), for the animation. */
  readonly last: (CheckersAction & { readonly captured: number }) | null;
}

/** Whole turns without a capture or a man move that end the round as a draw (40 per seat). */
export const QUIET_LIMIT = 80;

export const MAN = { p1: 1, p2: 3 } as const;
export const KING = { p1: 2, p2: 4 } as const;

export const seatOfPiece = (piece: Piece): Seat | null =>
  piece === 0 ? null : piece <= 2 ? "p1" : "p2";
export const isKing = (piece: Piece): boolean => piece === 2 || piece === 4;
/** The row where a man of `seat` is crowned. */
export const crownRow = (seat: Seat): number => (seat === "p1" ? 0 : ROWS - 1);

const initialSquares = (): Piece[] =>
  Array.from({ length: SQUARES }, (_, square): Piece => {
    if (square < 12) return MAN.p2;
    return square >= 20 ? MAN.p1 : 0;
  });

export const initialState = (firstSeat: Seat): CheckersState => ({
  turn: firstSeat,
  squares: initialSquares(),
  chain: null,
  winner: null,
  quiet: 0,
  plies: 0,
  last: null,
});

export const countPieces = (state: CheckersState, seat: Seat): number =>
  state.squares.reduce<number>((n, piece) => (seatOfPiece(piece) === seat ? n + 1 : n), 0);

/** Directions (indexes into `DIRECTIONS`) a piece may move in: men forward, kings everywhere. */
const ALL_DIRECTIONS: readonly number[] = [0, 1, 2, 3];
const FORWARD: Readonly<Record<Seat, readonly number[]>> = { p1: [0, 1], p2: [2, 3] };
const directionsOf = (piece: Piece): readonly number[] =>
  isKing(piece) ? ALL_DIRECTIONS : FORWARD[seatOfPiece(piece) as Seat];

/** Adds the jumps the piece on `square` could make now to `out`. */
export const collectJumps = (
  squares: readonly Piece[],
  square: number,
  out: CheckersAction[],
): void => {
  const piece = squares[square] as Piece;
  const seat = seatOfPiece(piece);
  if (seat === null) return;
  for (const direction of directionsOf(piece)) {
    const link = linkOf(square, direction);
    if (link.jump < 0 || squares[link.jump] !== 0) continue;
    const over = seatOfPiece(squares[link.step] as Piece);
    if (over !== null && over !== seat) out.push({ from: square, to: link.jump });
  }
};

/** Adds the plain steps the piece on `square` could make now to `out`. */
export const collectSteps = (
  squares: readonly Piece[],
  square: number,
  out: CheckersAction[],
): void => {
  for (const direction of directionsOf(squares[square] as Piece)) {
    const link = linkOf(square, direction);
    if (link.step >= 0 && squares[link.step] === 0) out.push({ from: square, to: link.step });
  }
};

/** The jumps the piece on `square` could make now. */
export const jumpsFrom = (squares: readonly Piece[], square: number): CheckersAction[] => {
  const hops: CheckersAction[] = [];
  collectJumps(squares, square, hops);
  return hops;
};

/** Every hop `seat` may play: the chain piece's jumps, else all jumps (forced), else all steps. */
export const hopsFor = (state: CheckersState, seat: Seat): CheckersAction[] => {
  if (state.winner !== null || state.turn !== seat) return [];
  if (state.chain !== null) return jumpsFrom(state.squares, state.chain);
  const jumps: CheckersAction[] = [];
  const steps: CheckersAction[] = [];
  for (let square = 0; square < SQUARES; square += 1) {
    if (seatOfPiece(state.squares[square] as Piece) !== seat) continue;
    collectJumps(state.squares, square, jumps);
    if (jumps.length === 0) collectSteps(state.squares, square, steps);
  }
  return jumps.length > 0 ? jumps : steps;
};

/** Whether `hop` is a capture. */
export const isJump = (hop: CheckersAction): boolean =>
  Math.abs(rowOf(hop.to) - rowOf(hop.from)) === 2;

/**
 * Plays one hop that is already known to be legal: moves, captures and crowns, and either keeps the
 * chain going or hands the turn over. With `settle` false it stops there, leaving `winner` null (the
 * search finds the end of the game itself, cheaper); the rules always settle.
 */
export const applyHop = <S extends CheckersState>(
  state: S,
  hop: CheckersAction,
  settle: boolean,
): S => {
  const seat = state.turn;
  const squares = state.squares.slice();
  const piece = squares[hop.from] as Piece;
  const jump = isJump(hop);
  const captured = jump ? jumpedSquare(hop.from, hop.to) : -1;
  const crowned = !isKing(piece) && rowOf(hop.to) === crownRow(seat);
  squares[hop.from] = 0;
  squares[hop.to] = crowned ? KING[seat] : piece;
  if (captured >= 0) squares[captured] = 0;
  const last = { ...hop, captured };
  const plies = state.plies + 1;
  if (jump && !crowned && jumpsFrom(squares, hop.to).length > 0) {
    return { ...state, squares, chain: hop.to, quiet: 0, plies, last };
  }
  const quiet = jump || !isKing(piece) ? 0 : state.quiet + 1;
  const next = {
    ...state,
    turn: otherSeat(seat),
    squares,
    chain: null,
    winner: null,
    quiet,
    plies,
    last,
  };
  if (!settle) return next;
  if (hopsFor(next, next.turn).length === 0) return { ...next, winner: seat };
  return quiet >= QUIET_LIMIT ? { ...next, winner: "draw" } : next;
};

/** Plays one hop for `seat`, with chain, crowning, hand-over and the result all settled. */
export const playHop = (state: CheckersState, seat: Seat, hop: CheckersAction): CheckersState => {
  const legal = hopsFor(state, seat).some(
    (entry) => entry.from === hop.from && entry.to === hop.to,
  );
  if (!legal) throw new RangeError(`checkers: ${seat} cannot play ${JSON.stringify(hop)}`);
  return applyHop(state, hop, true);
};

/** Identity of an action for the legality check; anything that is not two squares never matches. */
export const hopKey = (action: CheckersAction): string =>
  typeof action?.from === "number" && typeof action.to === "number"
    ? `${action.from}-${action.to}`
    : "invalid";

export const checkersSpec: GridGameSpec<CheckersState, CheckersAction> = {
  id: "45-checkers",
  match: { pointsToWin: 1, maxRounds: 1 },
  botThinkTicks: { 1: 42, 2: 54, 3: 66 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) => hopsFor(state, seat),
  play: playHop,
  result: (state) => state.winner,
  score: (state) => ({ p1: countPieces(state, "p1"), p2: countPieces(state, "p2") }),
  actionKey: hopKey,
};
