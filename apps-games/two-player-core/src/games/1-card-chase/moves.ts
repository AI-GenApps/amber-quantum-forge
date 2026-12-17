import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import { BASE, CASTLE, isOnRing, PAWNS, progressAt, RING_END, squareOf } from "./board";
import { type Card, LAUNCH_STEPS } from "./cards";

export type Pawns = PerSeat<readonly number[]>;

/** A move a seat can submit once a card is shown (a bot submits the same ones). */
export type MoveAction =
  | { readonly type: "move"; readonly pawn: number }
  | { readonly type: "swap"; readonly pawn: number; readonly rival: number };

export interface MoveResult {
  readonly pawns: Pawns;
  /** Progress of the moved pawn before and after. */
  readonly from: number;
  readonly to: number;
  /** The rival pawn sent back to base, if any. */
  readonly bumped: number | null;
}

/** The pawn of `seat` standing on ring `square`, or null. */
export const pawnOnSquare = (pawns: Pawns, seat: Seat, square: number): number | null => {
  const index = pawns[seat].findIndex((p) => isOnRing(p) && squareOf(seat, p) === square);
  return index < 0 ? null : index;
};

/** The progress a card would take pawn `pawn` of `seat` to, or null when that card cannot move it. */
export const targetOf = (pawns: Pawns, seat: Seat, pawn: number, card: Card): number | null => {
  const own = pawns[seat];
  const progress = own[pawn];
  if (progress === undefined) return null;
  let target: number | null = null;
  if (card.kind === "launch") target = progress === BASE ? 1 : null;
  else if (card.kind === "back")
    target = progress >= 2 && progress <= RING_END ? Math.max(1, progress - 3) : null;
  else if (card.kind === "step") {
    if (progress === BASE) target = card.steps <= LAUNCH_STEPS ? 1 : null;
    else
      target = progress < CASTLE && progress + card.steps <= CASTLE ? progress + card.steps : null;
  }
  if (target === null) return null;
  // Own pawns cannot share a square; only the castle holds any number.
  const blocked = own.some((other, index) => index !== pawn && other === target && target < CASTLE);
  return blocked ? null : target;
};

/** Every legal move for `seat` with `card`. Base pawns are listed once per base pawn (they are equal). */
export const legalMoves = (pawns: Pawns, seat: Seat, card: Card): readonly MoveAction[] => {
  const moves: MoveAction[] = [];
  if (card.kind === "swap") {
    const rival = otherSeat(seat);
    pawns[seat].forEach((mine, pawn) => {
      if (!isOnRing(mine)) return;
      pawns[rival].forEach((theirs, other) => {
        if (isOnRing(theirs)) moves.push({ type: "swap", pawn, rival: other });
      });
    });
    return moves;
  }
  for (let pawn = 0; pawn < PAWNS; pawn += 1) {
    if (targetOf(pawns, seat, pawn, card) !== null) moves.push({ type: "move", pawn });
  }
  return moves;
};

/** Moves with equal base pawns folded into the first one, for bots and listings. */
export const distinctMoves = (pawns: Pawns, seat: Seat, card: Card): readonly MoveAction[] => {
  let baseSeen = false;
  return legalMoves(pawns, seat, card).filter((move) => {
    if (move.type !== "move" || pawns[seat][move.pawn] !== BASE) return true;
    const keep = !baseSeen;
    baseSeen = true;
    return keep;
  });
};

const withProgress = (pawns: Pawns, seat: Seat, pawn: number, progress: number): Pawns => ({
  ...pawns,
  [seat]: pawns[seat].map((value, index) => (index === pawn ? progress : value)),
});

/** Plays a legal move on the pawn positions. Throws when the move is not legal for the card. */
export const applyMove = (pawns: Pawns, seat: Seat, card: Card, action: MoveAction): MoveResult => {
  const rival = otherSeat(seat);
  if (action.type === "swap") {
    const mine = pawns[seat][action.pawn];
    const theirs = pawns[rival][action.rival];
    if (card.kind !== "swap" || mine === undefined || theirs === undefined) {
      throw new RangeError("card chase: cannot swap those pawns with this card");
    }
    const to = progressAt(seat, squareOf(rival, theirs));
    const next = withProgress(pawns, seat, action.pawn, to);
    return {
      pawns: withProgress(next, rival, action.rival, progressAt(rival, squareOf(seat, mine))),
      from: mine,
      to,
      bumped: null,
    };
  }
  const from = pawns[seat][action.pawn];
  const to = targetOf(pawns, seat, action.pawn, card);
  if (from === undefined || to === null) {
    throw new RangeError("card chase: that pawn cannot move with this card");
  }
  let next = withProgress(pawns, seat, action.pawn, to);
  let bumped: number | null = null;
  if (isOnRing(to)) {
    bumped = pawnOnSquare(pawns, rival, squareOf(seat, to));
    if (bumped !== null) next = withProgress(next, rival, bumped, BASE);
  }
  return { pawns: next, from, to, bumped };
};

/** Total progress of a seat's pawns, for the draw-cap tie-break and the score display. */
export const totalProgress = (pawns: Pawns, seat: Seat): number =>
  pawns[seat].reduce((sum, value) => sum + value, 0);

export const allHome = (pawns: Pawns, seat: Seat): boolean =>
  pawns[seat].every((value) => value === CASTLE);
