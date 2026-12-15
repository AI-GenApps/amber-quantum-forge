import { otherSeat, type Seat } from "../../match/seats";
import { PUCKS_PER_SEAT, QUEEN_ID, STRIKE_CAP } from "./constants";
import { returnToCentre } from "./layout";
import type { CarromState, Piece, QueenState, StrikeRecord } from "./types";

/** Pucks a seat owns that are in a pocket, whoever potted them. */
export const downCount = (pieces: readonly Piece[], seat: Seat): number =>
  pieces.filter((p) => p.owner === seat && p.down).length;

/** The seat that strikes next: the same seat when it keeps the turn, else the other; null when both are out of strikes. */
export const nextSeat = (state: CarromState, seat: Seat, keeps: boolean): Seat | null => {
  const order = keeps ? [seat, otherSeat(seat)] : [otherSeat(seat), seat];
  return order.find((s) => state.strikes[s] < STRIKE_CAP) ?? null;
};

/** A seat wins with all nine pucks down and the queen covered. */
const hasWon = (pieces: readonly Piece[], queen: QueenState, seat: Seat): boolean =>
  downCount(pieces, seat) === PUCKS_PER_SEAT && queen.status === "covered" && queen.by === seat;

interface Verdict {
  readonly queen: QueenState;
  /** Piece ids going back to the centre, in order. */
  readonly back: readonly number[];
  readonly keeps: boolean;
  readonly record: Pick<StrikeRecord, "own" | "queen">;
}

const BOARD: QueenState = { status: "board", by: null };

/** A strike with a foul: the queen goes back, so does one of the seat's own pucks that was already down. */
const foulVerdict = (state: CarromState, seat: Seat): Verdict => {
  const owed = state.queen.status === "pending" && state.queen.by === seat;
  const queenOut = state.potted.includes(QUEEN_ID) || owed;
  const earlier = state.pieces
    .filter((p) => p.owner === seat && p.down && !state.potted.includes(p.id))
    .map((p) => p.id);
  const penalty = earlier.length === 0 ? [] : [Math.max(...earlier)];
  return {
    queen: queenOut ? BOARD : state.queen,
    back: [...(queenOut ? [QUEEN_ID] : []), ...penalty],
    keeps: false,
    record: { own: 0, queen: queenOut ? "returned" : null },
  };
};

/** A strike without a foul: the queen rules, the last-puck rule and whether the turn stays. */
const cleanVerdict = (state: CarromState, seat: Seat): Verdict => {
  const potted = state.potted.map((id) => state.pieces[id] as Piece);
  const own = potted.filter((p) => p.owner === seat);
  const queenPotted = state.potted.includes(QUEEN_ID);
  const owed = state.queen.status === "pending" && state.queen.by === seat;
  const coveredBefore = state.queen.status === "covered" && state.queen.by === seat;
  const downBefore = downCount(state.pieces, seat) - own.length;
  const queenLive = queenPotted || owed;

  // Last puck: with every puck down and no cover for the queen, the last one potted goes back, and the queen with it.
  const allDown = downBefore + own.length === PUCKS_PER_SEAT;
  const coverable = coveredBefore || (owed && own.length >= 1) || (queenPotted && own.length >= 2);
  if (allDown && own.length > 0 && !coverable) {
    const last = own[own.length - 1] as Piece;
    const kept = own.length - 1;
    return {
      queen: queenLive ? BOARD : state.queen,
      back: [...(queenLive ? [QUEEN_ID] : []), last.id],
      keeps: kept > 0,
      record: { own: kept, queen: queenLive ? "returned" : null },
    };
  }
  const noneLeft = downBefore + own.length === PUCKS_PER_SEAT;

  if (queenPotted) {
    const legal = downBefore + own.length >= 1;
    if (!legal) {
      return {
        queen: BOARD,
        back: [QUEEN_ID],
        keeps: false,
        record: { own: 0, queen: "returned" },
      };
    }
    const covered = own.length >= 1 || noneLeft;
    return {
      queen: { status: covered ? "covered" : "pending", by: seat },
      back: [],
      keeps: true,
      record: { own: own.length, queen: covered ? "covered" : "potted" },
    };
  }
  if (owed) {
    if (own.length >= 1) {
      return {
        queen: { status: "covered", by: seat },
        back: [],
        keeps: true,
        record: { own: own.length, queen: "covered" },
      };
    }
    return { queen: BOARD, back: [QUEEN_ID], keeps: false, record: { own: 0, queen: "returned" } };
  }
  return {
    queen: state.queen,
    back: [],
    keeps: own.length > 0,
    record: { own: own.length, queen: null },
  };
};

/**
 * The strike has settled (or was never made): reads what went down, applies the queen and puck
 * rules, puts returned pieces back at the centre and decides the turn. The result is a beat, or
 * the end of the round.
 */
export const finishStrike = (state: CarromState, skipped = false): CarromState => {
  const seat = state.turn;
  const rival = otherSeat(seat);
  const foul = skipped || state.strikerDown;
  const verdict = foul ? foulVerdict(state, seat) : cleanVerdict(state, seat);
  const strikes = { ...state.strikes, [seat]: state.strikes[seat] + 1 };
  let pieces: Piece[] = state.pieces.map((p) => ({ ...p, vx: 0, vy: 0 }));
  for (const id of verdict.back) pieces = returnToCentre(pieces, id);
  const rivalPotted = state.potted.filter((id) => pieces[id]?.owner === rival).length;
  const record: StrikeRecord = {
    seat,
    own: verdict.record.own,
    rival: rivalPotted,
    queen: verdict.record.queen,
    foul,
    skipped,
    keeps: verdict.keeps,
  };
  const settled: CarromState = {
    ...state,
    stage: "beat",
    stageTick: state.tick,
    pieces,
    striker: null,
    held: null,
    queen: verdict.queen,
    strikes,
    last: record,
  };
  if (hasWon(pieces, verdict.queen, seat)) return { ...settled, stage: "over", winner: seat };
  if (hasWon(pieces, verdict.queen, rival)) return { ...settled, stage: "over", winner: rival };
  if (nextSeat(settled, seat, verdict.keeps) === null) return judgeCap(settled);
  return settled;
};

/** Both seats are out of strikes: more pucks down wins, equal is a draw. */
const judgeCap = (state: CarromState): CarromState => {
  const a = downCount(state.pieces, "p1");
  const b = downCount(state.pieces, "p2");
  if (a === b) return { ...state, stage: "over", draw: true };
  return { ...state, stage: "over", winner: a > b ? "p1" : "p2" };
};
