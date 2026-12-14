import type { Rng } from "@web-games/kit";
import { createDeck } from "../../kits/card";
import type { Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { type CardId, DECK_SIZE, hasTrio, isTrio } from "./cards";
import {
  CLAIM_TICKS,
  FADE_TICKS,
  MAX_TABLE,
  POINTS_TO_WIN,
  REOPEN_TICKS,
  START_CARDS,
  type TriAction,
  type TriState,
  type TriView,
} from "./state";

const isSeat = (seat: unknown): seat is Seat => seat === "p1" || seat === "p2";
const isIndex = (state: TriState, card: unknown): card is number =>
  typeof card === "number" && Number.isInteger(card) && card >= 0 && card < state.table.length;

/** Deals 3 more cards (up to the table limit) until a trio is on the table or the deck is empty. */
const settle = (table: readonly CardId[], deck: readonly CardId[]) => {
  let cards = table;
  let rest = deck;
  while (!hasTrio(cards) && rest.length > 0 && cards.length < MAX_TABLE) {
    cards = [...cards, ...rest.slice(0, 3)];
    rest = rest.slice(3);
  }
  return { table: cards, deck: rest, over: !hasTrio(cards) };
};

/** A fresh round: 81 cards shuffled with the seeded generator, 12 dealt. */
export const initialState = (rng: Rng): TriState => {
  const all = Array.from({ length: DECK_SIZE }, (_, id) => id);
  const { draw } = createDeck(all, rng);
  return {
    tick: 0,
    ...settle(draw.slice(0, START_CARDS), draw.slice(START_CARDS)),
    claim: null,
    cooldown: 0,
    fade: 0,
    epoch: 0,
    scores: { p1: 0, p2: 0 },
    lastResult: null,
    winner: null,
  };
};

/** Whether `seat` may press claim now. */
export const canClaim = (state: TriState): boolean =>
  state.claim === null && state.cooldown === 0 && !state.over && state.winner === null;

export const isLegal = (state: TriState, seat: Seat, action: TriAction): boolean => {
  if (!isSeat(seat) || state.winner !== null || action === null || typeof action !== "object") {
    return false;
  }
  if (action.type === "claim") return canClaim(state);
  const claim = state.claim;
  if (claim === null || claim.seat !== seat || !isIndex(state, action.card)) return false;
  if (action.type === "pick") return !claim.picks.includes(action.card);
  return action.type === "unpick" && claim.picks.includes(action.card);
};

/** The seat leading on points wins; equal points draw. */
const byPoints = (state: TriState): Seat | "draw" =>
  state.scores.p1 === state.scores.p2 ? "draw" : state.scores.p1 > state.scores.p2 ? "p1" : "p2";

/** Sets the winner once a seat has 6 points or the table is out of trios. */
const decide = (state: TriState): TriState => {
  if (state.scores.p1 >= POINTS_TO_WIN) return { ...state, winner: "p1" };
  if (state.scores.p2 >= POINTS_TO_WIN) return { ...state, winner: "p2" };
  return state.over ? { ...state, winner: byPoints(state) } : state;
};

/** A claim ends: a valid trio scores and is cleared, anything else costs a point and locks the table. */
const finishClaim = (state: TriState, picks: readonly number[]): TriState => {
  const claim = state.claim;
  if (claim === null) return state;
  const seat = claim.seat;
  const cards = picks.map((index) => state.table[index] as CardId);
  const ok =
    cards.length === 3 && isTrio(cards[0] as CardId, cards[1] as CardId, cards[2] as CardId);
  const base = { ...state, claim: null, epoch: state.epoch + 1, lastResult: { seat, ok, cards } };
  if (!ok) {
    const scores = { ...state.scores, [seat]: Math.max(0, state.scores[seat] - 1) };
    return { ...base, scores, cooldown: REOPEN_TICKS };
  }
  const replace = state.table.length <= START_CARDS && state.deck.length >= 3;
  let dealt = 0;
  const table = replace
    ? state.table.map((card, index) =>
        picks.includes(index) ? (state.deck[dealt++] as CardId) : card,
      )
    : state.table.filter((_, index) => !picks.includes(index));
  const next = settle(table, replace ? state.deck.slice(3) : state.deck);
  const scores = { ...state.scores, [seat]: state.scores[seat] + 1 };
  return decide({ ...base, ...next, scores, fade: FADE_TICKS });
};

export const apply = (state: TriState, seat: Seat, action: TriAction): TriState => {
  if (!isLegal(state, seat, action)) {
    throw new RangeError(`tri-match: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  if (action.type === "claim") {
    return { ...state, claim: { seat, left: CLAIM_TICKS, picks: [] }, epoch: state.epoch + 1 };
  }
  const claim = state.claim as NonNullable<TriState["claim"]>;
  const picks =
    action.type === "pick"
      ? [...claim.picks, action.card]
      : claim.picks.filter((index) => index !== action.card);
  if (picks.length === 3) return finishClaim(state, picks);
  return { ...state, claim: { ...claim, picks } };
};

/** One fixed step: the claim timer, the reopen lock and the fade-in. */
export const step = (state: TriState): TriState => {
  if (state.winner !== null) return state;
  const aged = { ...state, tick: state.tick + 1, fade: Math.max(0, state.fade - 1) };
  const claim = state.claim;
  if (claim === null) return { ...aged, cooldown: Math.max(0, state.cooldown - 1) };
  if (claim.left > 1) return { ...aged, claim: { ...claim, left: claim.left - 1 } };
  return finishClaim(aged, claim.picks);
};

export const outcome = (state: TriState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: TriState, seat: Seat): TriView => ({
  you: seat,
  tick: state.tick,
  table: state.table,
  deckLeft: state.deck.length,
  claim: state.claim,
  cooldown: state.cooldown,
  fade: state.fade,
  epoch: state.epoch,
  scores: state.scores,
  lastResult: state.lastResult,
  over: state.over,
  winner: state.winner,
});

export const legalActions = (state: TriState, seat: Seat): readonly TriAction[] => {
  if (state.winner !== null) return [];
  if (canClaim(state)) return [{ type: "claim" }];
  const claim = state.claim;
  if (claim === null || claim.seat !== seat) return [];
  return state.table.map(
    (_, card): TriAction => ({ type: claim.picks.includes(card) ? "unpick" : "pick", card }),
  );
};
