import type { Rng } from "@web-games/kit";
import { DECK40 } from "../../kits/deck40";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { bestGroups, layOff, looseOf } from "./groups";
import type { RummyAction, RummyResult, RummyState, RummyView } from "./types";

const HAND = 7;
const START = 50;
/** Closing keeps at most this many loose points. */
export const LIMIT = 5;
/** Added for using all seven cards, never above the start. */
const BONUS = 10;
const DEALS = 10;

type Carry = Pick<RummyState, "mode" | "deal" | "starter" | "scores">;

function dealt(rng: Rng, carry: Carry): RummyState {
  const deck = rng.shuffle(Array.from({ length: DECK40 }, (_, id) => id));
  return {
    mode: carry.mode,
    phase: "play",
    step: "take",
    deal: carry.deal,
    starter: carry.starter,
    turn: carry.starter,
    hands: { p1: deck.slice(0, HAND), p2: deck.slice(HAND, HAND * 2) },
    pile: deck.slice(HAND * 2, HAND * 2 + 1),
    stock: deck.slice(HAND * 2 + 1),
    taken: null,
    known: { p1: [], p2: [] },
    turns: 0,
    renewed: false,
    scores: { ...carry.scores },
    last: null,
    result: null,
    winner: null,
  };
}

export function initialState(context: InitContext): RummyState {
  return dealt(context.rng, {
    mode: context.mode,
    deal: 1,
    starter: context.firstSeat,
    scores: { p1: START, p2: START },
  });
}

/** The cards of an eight-card hand that may be put down, and those that would close with it. */
function drops(state: RummyState, seat: Seat) {
  const hand = state.hands[seat];
  const allowed = hand.filter((card) => card !== state.taken);
  // Each seat finishes one turn before anyone may close.
  const closing =
    state.turns < 2
      ? []
      : allowed.filter((card) => looseOf(hand.filter((other) => other !== card)) <= LIMIT);
  return { allowed, closing };
}

export function legalActions(state: RummyState, seat: Seat): RummyAction[] {
  if (state.turn !== seat || state.phase === "over") return [];
  if (state.phase === "summary") return [{ type: "next" }];
  if (state.step === "take") {
    const moves: RummyAction[] = [{ type: "take", from: "stock" }];
    if (state.pile.length) moves.push({ type: "take", from: "pile" });
    return moves;
  }
  const { allowed, closing } = drops(state, seat);
  return [
    ...allowed.map((card): RummyAction => ({ type: "drop", card })),
    ...closing.map((card): RummyAction => ({ type: "close", card })),
  ];
}

export function isLegal(state: RummyState, seat: Seat, action: RummyAction) {
  return legalActions(state, seat).some(
    (legal) =>
      legal.type === action.type &&
      (!("card" in legal) || ("card" in action && legal.card === action.card)) &&
      (!("from" in legal) || ("from" in action && legal.from === action.from)),
  );
}

/** Ends the deal with these points, and the match when someone is out or the deals are done. */
function settle(state: RummyState, result: RummyResult) {
  state.result = result;
  state.scores = {
    p1: state.scores.p1 + result.change.p1,
    p2: state.scores.p2 + result.change.p2,
  };
  const { p1, p2 } = state.scores;
  const over = result.kind === "run" || p1 <= 0 || p2 <= 0 || state.deal >= DEALS;
  state.phase = over ? "over" : "summary";
  state.step = "take";
  state.taken = null;
  if (!over) {
    // The seat that will not be first in the next deal presses Next, so the other gets a covered
    // hand. Against the bot that is always the player.
    state.turn = state.mode === "bot" ? "p1" : state.starter;
    return;
  }
  state.turn = null;
  state.winner = result.kind === "run" ? result.closer : p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2";
}

function close(state: RummyState, seat: Seat) {
  const other = otherSeat(seat);
  const mine = bestGroups(state.hands[seat]);
  const run =
    mine.groups[0]?.length === HAND && mine.loose.length === 0 && isOneRun(mine.groups[0]);
  const clean = mine.loose.length === 0;
  const theirs = clean
    ? { ...bestGroups(state.hands[other]), laid: [] }
    : layOff(mine.groups, state.hands[other]);
  const pair = <T>(a: T, b: T) => ({ [seat]: a, [other]: b }) as PerSeat<T>;
  const bonus = Math.max(0, Math.min(BONUS, START - state.scores[seat]));
  settle(state, {
    closer: seat,
    kind: run ? "run" : clean ? "seven" : "close",
    groups: pair(mine.groups, theirs.groups),
    laid: theirs.laid,
    loose: pair(mine.loose, theirs.loose),
    change: run ? pair(0, 0) : pair(clean ? bonus : 0 - mine.points, 0 - theirs.points),
  });
}

const isOneRun = (group: readonly number[]) => group.every((card, i) => card === group[0]! + i);

/** Nobody closed and no card is left to draw: both lose their loose cards. */
function runOut(state: RummyState) {
  const p1 = bestGroups(state.hands.p1),
    p2 = bestGroups(state.hands.p2);
  settle(state, {
    closer: null,
    kind: "stock",
    groups: { p1: p1.groups, p2: p2.groups },
    laid: [],
    loose: { p1: p1.loose, p2: p2.loose },
    change: { p1: 0 - p1.points, p2: 0 - p2.points },
  });
}

const clone = (state: RummyState): RummyState => ({
  ...state,
  hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
  stock: [...state.stock],
  pile: [...state.pile],
  known: { p1: [...state.known.p1], p2: [...state.known.p2] },
});

export function apply(state: RummyState, seat: Seat, action: RummyAction, rng: Rng): RummyState {
  if (action.type === "next")
    return dealt(rng, {
      mode: state.mode,
      deal: state.deal + 1,
      starter: otherSeat(state.starter),
      scores: state.scores,
    });
  const next = clone(state);
  const hand = next.hands[seat];
  if (action.type === "take") {
    let card: number;
    if (action.from === "pile") {
      card = next.pile.pop()!;
      next.taken = card;
      next.known[seat].push(card);
      next.last = { seat, kind: "pile", card };
    } else {
      if (!next.stock.length) {
        // The discards under the top one become the new stock, once in a deal.
        next.stock = rng.shuffle(next.pile.slice(0, -1));
        next.pile = next.pile.slice(-1);
        next.renewed = true;
      }
      card = next.stock.pop()!;
      next.last = { seat, kind: "stock", card: null };
    }
    hand.push(card);
    next.step = "drop";
    return next;
  }
  hand.splice(hand.indexOf(action.card), 1);
  next.known = { ...next.known, [seat]: next.known[seat].filter((card) => card !== action.card) };
  next.pile.push(action.card);
  next.last = { seat, kind: action.type, card: action.card };
  next.turns++;
  next.taken = null;
  if (action.type === "close") close(next, seat);
  // Tested as a turn starts: after the one new stock there is no other.
  else if (!next.stock.length && next.renewed) runOut(next);
  else {
    next.step = "take";
    next.turn = otherSeat(seat);
  }
  return next;
}

export const outcome = (state: RummyState): RoundOutcome | null =>
  state.winner ? { winner: state.winner } : null;

/** Points as shown: a score below nothing reads as nothing. */
export const score = (state: RummyState): PerSeat<number> => ({
  p1: Math.max(0, state.scores.p1),
  p2: Math.max(0, state.scores.p2),
});

const copy = (groups: PerSeat<number[][]>) => ({
  p1: groups.p1.map((group) => [...group]),
  p2: groups.p2.map((group) => [...group]),
});

/** Every field is named: the other hand and the stock must never reach this seat. */
export function view(state: RummyState, seat: Seat): RummyView {
  const mine = state.turn === seat;
  const dropping = mine && state.phase === "play" && state.step === "drop";
  const { result } = state;
  return {
    you: seat,
    turn: state.turn,
    winner: state.winner,
    phase: state.phase,
    step: state.step,
    deal: state.deal,
    starter: state.starter,
    hand: [...state.hands[seat]],
    sizes: { p1: state.hands.p1.length, p2: state.hands.p2.length },
    stock: state.stock.length,
    pile: [...state.pile],
    taken: mine ? state.taken : null,
    known: [...state.known[otherSeat(seat)]],
    canClose: dropping ? drops(state, seat).closing : [],
    turns: state.turns,
    renewed: state.renewed,
    scores: score(state),
    last: state.last && { ...state.last },
    result: result && {
      closer: result.closer,
      kind: result.kind,
      groups: copy(result.groups),
      laid: [...result.laid],
      loose: { p1: [...result.loose.p1], p2: [...result.loose.p2] },
      change: { ...result.change },
    },
  };
}
