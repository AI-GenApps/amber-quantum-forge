import type { Rng } from "@web-games/kit";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { COLORS, DECK, face, isAny, worth } from "./deck";
import type { DealResult, TintAction, TintState, TintView } from "./types";

export const HAND = 7;
export const TARGET = 50;
export const DEALS = 7;
/** A deal this long is stopped and counted as stuck. */
export const LIMIT = 240;

/** The only luck left after the deal: a reshuffle of the discards, and the bot's ties. */
export type Dice = Pick<Rng, "shuffle" | "int">;

type Carry = Pick<TintState, "mode" | "deal" | "starter" | "scores">;

function dealt(rng: Rng, carry: Carry): TintState {
  const pile = rng.shuffle(Array.from({ length: DECK }, (_, id) => id));
  const p1 = pile.splice(-HAND),
    p2 = pile.splice(-HAND);
  // The first number card from the top starts the discards; the cards above it stay in the pile.
  let top = pile.length - 1;
  while (face(pile[top] as number).kind !== "number") top--;
  const [start] = pile.splice(top, 1) as [number];
  return {
    mode: carry.mode,
    phase: "play",
    turn: carry.starter,
    deal: carry.deal,
    starter: carry.starter,
    hands: { p1, p2 },
    pile,
    played: [start],
    color: face(start).color as number,
    drawn: null,
    passes: 0,
    actions: 0,
    scores: { ...carry.scores },
    last: null,
    result: null,
    winner: null,
  };
}

export function initialState(context: InitContext): TintState {
  return dealt(context.rng, {
    mode: context.mode,
    deal: 1,
    starter: context.firstSeat,
    scores: { p1: 0, p2: 0 },
  });
}

/** Whether a card may go on `top` while `color` is in play, given the rest of the hand. */
export function fits(card: number, hand: readonly number[], top: number, color: number) {
  const mine = face(card);
  if (mine.kind === "any") return true;
  if (mine.kind === "any3") return hand.every((held) => face(held).color !== color);
  if (mine.color === color) return true;
  const under = face(top);
  if (mine.kind !== under.kind) return false;
  return mine.kind !== "number" || mine.value === under.value;
}

/** Every card of the hand that may be laid, once for each colour an Any card can choose. */
export function lays(hand: readonly number[], top: number, color: number, only?: number | null) {
  const moves: Extract<TintAction, { type: "lay" }>[] = [];
  for (const card of [...hand].sort((a, b) => a - b)) {
    if ((only != null && card !== only) || !fits(card, hand, top, color)) continue;
    if (!isAny(card)) moves.push({ type: "lay", card });
    else
      for (let chosen = 0; chosen < COLORS; chosen++)
        moves.push({ type: "lay", card, color: chosen });
  }
  return moves;
}

/** Whether a card can still be taken: the pile, or the discards under the top one. */
const takeable = (pile: number, played: number) => pile > 0 || played > 1;

export function legalActions(state: TintState, seat: Seat): TintAction[] {
  if (state.turn !== seat || state.phase === "over") return [];
  if (state.phase === "summary") return [{ type: "next" }];
  const moves: TintAction[] = lays(
    state.hands[seat],
    state.played.at(-1) as number,
    state.color,
    state.drawn,
  );
  if (state.drawn !== null) moves.push({ type: "pass" });
  else if (takeable(state.pile.length, state.played.length)) moves.push({ type: "draw" });
  else moves.push({ type: "pass" });
  return moves;
}

export function isLegal(state: TintState, seat: Seat, action: TintAction) {
  return legalActions(state, seat).some(
    (legal) =>
      legal.type === action.type &&
      (legal.type !== "lay" ||
        action.type !== "lay" ||
        (legal.card === action.card && legal.color === action.color)),
  );
}

/** Moves up to `count` cards into a hand, shuffling the discards into a new pile when it runs out. */
function take(state: TintState, seat: Seat, count: number, rng: Dice) {
  let taken = 0;
  for (; taken < count; taken++) {
    if (!state.pile.length) {
      if (state.played.length < 2) break;
      state.pile = rng.shuffle(state.played.slice(0, -1));
      state.played = state.played.slice(-1);
    }
    state.hands[seat].push(state.pile.pop() as number);
  }
  return taken;
}

const total = (hand: readonly number[]) => hand.reduce((sum, card) => sum + worth(card), 0);

function endDeal(state: TintState, reason: DealResult["reason"], out?: Seat) {
  const left = { p1: total(state.hands.p1), p2: total(state.hands.p2) };
  const lower = left.p1 === left.p2 ? null : left.p1 < left.p2 ? "p1" : "p2";
  const winner = out ?? lower;
  const points = !winner ? 0 : out ? left[otherSeat(out)] : Math.abs(left.p1 - left.p2);
  if (winner) state.scores = { ...state.scores, [winner]: state.scores[winner] + points };
  const { p1, p2 } = state.scores;
  state.result = { winner, points, reason, left };
  state.drawn = null;
  if (Math.max(p1, p2) >= TARGET || state.deal >= DEALS) {
    state.phase = "over";
    state.turn = null;
    state.winner = p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2";
    return;
  }
  state.phase = "summary";
  // The seat that will not start the next deal presses Next, so the starter gets a covered hand.
  // Against the bot that is always the player.
  state.turn = state.mode === "bot" ? "p1" : state.starter;
}

/** One lay, draw or pass, changing `state`. The bot plays its guesses out with this. */
export function act(state: TintState, seat: Seat, action: TintAction, rng: Dice) {
  if (action.type === "next") return;
  const rival = otherSeat(seat);
  state.actions++;
  state.last = { seat, kind: action.type, card: null, color: null, added: 0 };
  if (action.type === "lay") {
    const { card } = action;
    const { kind, color } = face(card);
    const hand = state.hands[seat];
    hand.splice(hand.indexOf(card), 1);
    state.played.push(card);
    state.color = action.color ?? (color as number);
    state.drawn = null;
    state.passes = 0;
    state.last.card = card;
    state.last.color = state.color;
    const add = kind === "add2" ? 2 : kind === "any3" ? 3 : 0;
    if (add) state.last.added = take(state, rival, add, rng);
    // With two players, Skip, Return and the Add cards all bring the turn straight back.
    state.turn = kind === "number" || kind === "any" ? rival : seat;
    if (!hand.length) return endDeal(state, "out", seat);
  } else if (action.type === "draw") {
    take(state, seat, 1, rng);
    const card = state.hands[seat].at(-1) as number;
    state.passes = 0;
    if (fits(card, state.hands[seat], state.played.at(-1) as number, state.color))
      state.drawn = card;
    else state.turn = rival;
  } else {
    if (state.drawn === null) state.passes++;
    state.drawn = null;
    state.turn = rival;
  }
  if (state.passes >= 2 || state.actions >= LIMIT) endDeal(state, "stuck");
}

export const clone = (state: TintState): TintState => ({
  ...state,
  hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
  pile: [...state.pile],
  played: [...state.played],
  scores: { ...state.scores },
});

export function apply(state: TintState, seat: Seat, action: TintAction, rng: Rng): TintState {
  if (action.type === "next")
    return dealt(rng, {
      mode: state.mode,
      deal: state.deal + 1,
      starter: otherSeat(state.starter),
      scores: state.scores,
    });
  const next = clone(state);
  act(next, seat, action, rng);
  return next;
}

export const outcome = (state: TintState): RoundOutcome | null =>
  state.winner ? { winner: state.winner } : null;

/** Every field is named: a hand, the pile order and the seed must never reach the other seat. */
export function view(state: TintState, seat: Seat): TintView {
  const rival = otherSeat(seat);
  return {
    you: seat,
    turn: state.turn,
    phase: state.phase,
    deal: state.deal,
    starter: state.starter,
    hand: [...state.hands[seat]],
    rival: state.phase === "play" ? null : [...state.hands[rival]],
    sizes: { p1: state.hands.p1.length, p2: state.hands.p2.length },
    pile: state.pile.length,
    played: [...state.played],
    color: state.color,
    drawn: state.turn === seat ? state.drawn : null,
    scores: { ...state.scores },
    last: state.last && { ...state.last },
    result: state.result && { ...state.result, left: { ...state.result.left } },
    winner: state.winner,
  };
}
