import type { Rng } from "@web-games/kit";
import { createDeck, discardCards, drawCards } from "../../kits/card";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { PAWNS } from "./board";
import { buildDeck, EXTRA_DRAW_STEPS } from "./cards";
import {
  allHome,
  applyMove,
  distinctMoves,
  legalMoves,
  type MoveAction,
  totalProgress,
} from "./moves";
import {
  type ChaseAction,
  type ChaseState,
  type ChaseView,
  DRAW_CAP,
  type LastPlay,
} from "./state";

export const initialState = (rng: Rng, firstSeat: Seat): ChaseState => ({
  turn: firstSeat,
  phase: "draw",
  pawns: { p1: Array(PAWNS).fill(0), p2: Array(PAWNS).fill(0) },
  deck: createDeck(buildDeck(), rng),
  shown: null,
  shownBy: null,
  extra: false,
  draws: { p1: 0, p2: 0 },
  last: null,
  winner: null,
});

const isIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < PAWNS;

/** Legal moves for the shown card; empty outside the move phase. */
export const movesOf = (state: ChaseState, seat: Seat): readonly MoveAction[] =>
  state.phase === "move" && state.shown !== null && state.turn === seat
    ? legalMoves(state.pawns, seat, state.shown)
    : [];

export const isLegal = (state: ChaseState, seat: Seat, action: ChaseAction): boolean => {
  if (
    state.winner !== null ||
    seat !== state.turn ||
    action === null ||
    typeof action !== "object"
  ) {
    return false;
  }
  if (action.type === "draw") return state.phase === "draw";
  if (state.phase !== "move") return false;
  const moves = movesOf(state, seat);
  if (action.type === "move") {
    return isIndex(action.pawn) && moves.some((m) => m.type === "move" && m.pawn === action.pawn);
  }
  return (
    action.type === "swap" &&
    isIndex(action.pawn) &&
    isIndex(action.rival) &&
    moves.some((m) => m.type === "swap" && m.pawn === action.pawn && m.rival === action.rival)
  );
};

/** Lists the legal actions, with equal base pawns folded into one. */
export const legalActions = (state: ChaseState, seat: Seat): readonly ChaseAction[] => {
  if (state.winner !== null || seat !== state.turn) return [];
  if (state.phase === "draw") return [{ type: "draw" }];
  return state.shown === null ? [] : distinctMoves(state.pawns, seat, state.shown);
};

const progressOf = (state: ChaseState): PerSeat<number> => ({
  p1: totalProgress(state.pawns, "p1"),
  p2: totalProgress(state.pawns, "p2"),
});

/** The turn passes to the other seat; after 90 draws each the leader on progress wins. */
const passTurn = (state: ChaseState): ChaseState => {
  const next: ChaseState = { ...state, turn: otherSeat(state.turn), phase: "draw", extra: false };
  if (state.draws.p1 < DRAW_CAP || state.draws.p2 < DRAW_CAP) return next;
  const total = progressOf(state);
  const winner = total.p1 === total.p2 ? "draw" : total.p1 > total.p2 ? "p1" : "p2";
  return { ...next, winner };
};

const draw = (state: ChaseState, rng: Rng): ChaseState => {
  const seat = state.turn;
  const { cards, deck } = drawCards(state.deck, 1, rng);
  const card = cards[0];
  if (card === undefined) throw new RangeError("card chase: the deck is empty");
  const drawn: ChaseState = {
    ...state,
    deck,
    shown: card,
    shownBy: seat,
    draws: { ...state.draws, [seat]: state.draws[seat] + 1 },
    phase: "move",
  };
  if (legalMoves(drawn.pawns, seat, card).length > 0) return drawn;
  const last: LastPlay = { seat, card, kind: "pass", pawn: null, from: 0, to: 0, bumped: null };
  return passTurn({ ...drawn, deck: discardCards(deck, [card]), last });
};

const play = (state: ChaseState, action: MoveAction): ChaseState => {
  const seat = state.turn;
  const card = state.shown;
  if (card === null) throw new RangeError("card chase: no card to play");
  const result = applyMove(state.pawns, seat, card, action);
  const last: LastPlay = {
    seat,
    card,
    kind: action.type,
    pawn: action.pawn,
    from: result.from,
    to: result.to,
    bumped: result.bumped,
  };
  const moved: ChaseState = {
    ...state,
    pawns: result.pawns,
    deck: discardCards(state.deck, [card]),
    last,
  };
  if (allHome(result.pawns, seat)) return { ...moved, winner: seat };
  const again = card.kind === "step" && card.steps === EXTRA_DRAW_STEPS && !state.extra;
  return again ? { ...moved, phase: "draw", extra: true } : passTurn(moved);
};

export const apply = (state: ChaseState, seat: Seat, action: ChaseAction, rng: Rng): ChaseState => {
  if (!isLegal(state, seat, action)) {
    throw new RangeError(`card chase: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  return action.type === "draw" ? draw(state, rng) : play(state, action);
};

export const outcome = (state: ChaseState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: ChaseState, seat: Seat): ChaseView => ({
  you: seat,
  turn: state.turn,
  phase: state.phase,
  pawns: state.pawns,
  shown: state.shown,
  shownBy: state.shownBy,
  deckLeft: state.deck.draw.length,
  discard: state.deck.discard,
  extra: state.extra,
  draws: state.draws,
  last: state.last,
  winner: state.winner,
});
