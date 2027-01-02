import type { Rng } from "@web-games/kit";
import { DECK40 } from "../../kits/deck40";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { envidoCalls, envidoStake } from "./calls";
import { nextStake, type Rules, rulesOf, SETS } from "./sets";
import { envidoOf } from "./strength";
import { handWinner, leader, trickWinner } from "./tricks";
import type { TrucoAction, TrucoState, TrucoView, Word } from "./types";

type Carry = Pick<TrucoState, "rules" | "mode" | "deal" | "starter" | "scores">;

/** Whether someone is one point short in a set where that stops all calls. */
function quiet(state: Pick<TrucoState, "rules" | "scores">) {
  const { eleven } = SETS[state.rules];
  return eleven !== null && Math.max(state.scores.p1, state.scores.p2) >= eleven;
}

/** The seat that alone is one point short, and so chooses whether to play the hand. */
function chooser({ rules, scores }: Pick<TrucoState, "rules" | "scores">): Seat | null {
  const { eleven } = SETS[rules];
  if (eleven === null || scores.p1 >= eleven === scores.p2 >= eleven) return null;
  return scores.p1 >= eleven ? "p1" : "p2";
}

function dealt(rng: Rng, carry: Carry): TrucoState {
  const deck = rng.shuffle(Array.from({ length: DECK40 }, (_, id) => id));
  const p1 = deck.slice(0, 3),
    p2 = deck.slice(3, 6);
  const choosing = chooser(carry);
  return {
    rules: carry.rules,
    mode: carry.mode,
    phase: "play",
    step: choosing ? "eleven" : "play",
    deal: carry.deal,
    starter: carry.starter,
    turn: choosing ?? carry.starter,
    mover: carry.starter,
    dealt: { p1, p2 },
    hands: { p1: [...p1], p2: [...p2] },
    table: { p1: [], p2: [] },
    tricks: [],
    vira: SETS[carry.rules].turns ? (deck[6] as number) : null,
    value: 1,
    raiser: null,
    raise: null,
    chain: [],
    asker: null,
    envido: null,
    scores: { ...carry.scores },
    last: null,
    result: null,
    winner: null,
  };
}

export function initialState(context: InitContext): TrucoState {
  return dealt(context.rng, {
    rules: rulesOf(context.options),
    mode: context.mode,
    deal: 1,
    starter: context.firstSeat,
    scores: { p1: 0, p2: 0 },
  });
}

/** Whether envido may be opened: first trick, own card not yet played, and no truco accepted. */
function opens(state: TrucoState, seat: Seat) {
  return (
    SETS[state.rules].envido &&
    !state.chain.length &&
    !state.tricks.length &&
    !state.table[seat].length &&
    state.value === 1 &&
    // Envido goes first: it may answer the first truco, not a later raise.
    (!state.raise || state.raise.to === nextStake(state.rules, 1))
  );
}

/** The calls `seat` may make now. */
function calls(state: TrucoState, seat: Seat): Word[] {
  if (state.turn !== seat || state.phase !== "play" || state.step === "eleven") return [];
  if (quiet(state)) return [];
  if (state.step === "envido") return envidoCalls(state.chain);
  const words: Word[] = opens(state, seat) ? ["envido", "real", "falta"] : [];
  // A waiting raise may be raised again by the one answering it; otherwise only by whoever
  // accepted the last one.
  const may = state.raise || state.raiser === null || state.raiser === seat;
  if (may && nextStake(state.rules, state.raise?.to ?? state.value) !== null) words.push("truco");
  return words;
}

export function legalActions(state: TrucoState, seat: Seat): TrucoAction[] {
  if (state.turn !== seat || state.phase === "over") return [];
  if (state.phase === "summary") return [{ type: "next" }];
  const moves: TrucoAction[] =
    state.step === "play" ? state.hands[seat].map((card) => ({ type: "throw", card })) : [];
  for (const word of calls(state, seat)) moves.push({ type: "say", word });
  if (state.step === "play") moves.push({ type: "leave" });
  else moves.push({ type: "reply", yes: true }, { type: "reply", yes: false });
  return moves;
}

export function isLegal(state: TrucoState, seat: Seat, action: TrucoAction) {
  return legalActions(state, seat).some(
    (legal) =>
      legal.type === action.type &&
      (!("card" in legal) || ("card" in action && legal.card === action.card)) &&
      (!("word" in legal) || ("word" in action && legal.word === action.word)) &&
      (!("yes" in legal) || ("yes" in action && legal.yes === action.yes)),
  );
}

/** Adds points, stopping at the target. Returns true when that ends the match. */
function score(state: TrucoState, seat: Seat, points: number) {
  const { target } = SETS[state.rules];
  state.scores = { ...state.scores, [seat]: Math.min(target, state.scores[seat] + points) };
  if (state.scores[seat] < target) return false;
  state.phase = "over";
  state.step = "play";
  state.raise = null;
  state.turn = null;
  state.winner = seat;
  return true;
}

function endHand(state: TrucoState, winner: Seat | null, points: number) {
  state.result = { winner, points: winner ? points : 0 };
  state.step = "play";
  state.raise = null;
  if (winner && score(state, winner, points)) return;
  state.phase = "summary";
  // The seat that will not be first in the next hand presses Next, so the other gets a covered
  // hand. Against the bot that is always the player.
  state.turn = state.mode === "bot" ? "p1" : state.starter;
}

/** Back to whoever was about to play a card. */
function resume(state: TrucoState) {
  state.step = "play";
  state.turn = state.mover;
}

function settleEnvido(state: TrucoState, seat: Seat, yes: boolean) {
  const stake = envidoStake(state.chain, state.scores, SETS[state.rules].target);
  let winner = state.asker as Seat;
  if (yes) {
    const first = envidoOf(state.dealt[state.starter]).count,
      second = envidoOf(state.dealt[otherSeat(state.starter)]).count;
    winner = second > first ? otherSeat(state.starter) : state.starter;
  }
  const points = yes ? stake.yes : stake.no;
  state.envido = { kind: yes ? "won" : "refused", winner, points };
  if (score(state, winner, points)) return;
  // A truco left waiting is answered next, by the one who did not ask for it.
  if (!state.raise) return resume(state);
  state.step = "truco";
  state.turn = otherSeat(state.raise.by);
}

function throwCard(state: TrucoState, seat: Seat, card: number) {
  const hand = state.hands[seat];
  hand.splice(hand.indexOf(card), 1);
  state.table[seat].push(card);
  const index = state.tricks.length;
  const other = otherSeat(seat);
  if (state.table[other].length <= index) {
    state.mover = other;
    state.turn = other;
    return;
  }
  const set = SETS[state.rules];
  const strength = (who: Seat) => set.strength(state.table[who][index] as number, state.vira);
  state.tricks.push(trickWinner(strength("p1"), strength("p2")));
  const winner = handWinner(state.tricks, set.tied(state.starter));
  if (winner !== undefined) return endHand(state, winner, state.value);
  state.mover = leader(state.tricks, state.starter, state.tricks.length);
  state.turn = state.mover;
}

const clone = (state: TrucoState): TrucoState => ({
  ...state,
  dealt: { p1: [...state.dealt.p1], p2: [...state.dealt.p2] },
  hands: { p1: [...state.hands.p1], p2: [...state.hands.p2] },
  table: { p1: [...state.table.p1], p2: [...state.table.p2] },
  tricks: [...state.tricks],
  chain: [...state.chain],
  scores: { ...state.scores },
});

export function apply(state: TrucoState, seat: Seat, action: TrucoAction, rng: Rng): TrucoState {
  if (action.type === "next")
    return dealt(rng, {
      rules: state.rules,
      mode: state.mode,
      deal: state.deal + 1,
      starter: otherSeat(state.starter),
      scores: state.scores,
    });
  const next = clone(state);
  const other = otherSeat(seat);
  next.last = { seat, kind: "throw", word: null, to: null };
  if (action.type === "throw") throwCard(next, seat, action.card);
  else if (action.type === "leave") {
    next.last.kind = "leave";
    endHand(next, other, next.value);
  } else if (action.type === "say") {
    next.last = { seat, kind: "say", word: action.word, to: null };
    if (action.word === "truco") {
      // Raising again accepts the raise that was waiting.
      if (next.raise) next.value = next.raise.to;
      const to = nextStake(next.rules, next.value) as number;
      next.raise = { by: seat, to };
      next.last.to = to;
      next.step = "truco";
    } else {
      next.chain.push(action.word);
      next.asker = seat;
      next.step = "envido";
    }
    next.turn = other;
  } else if (next.step === "eleven") {
    next.last = { seat, kind: action.yes ? "yes" : "no", word: null, to: null };
    if (action.yes) {
      next.value = nextStake(next.rules, 1) as number;
      resume(next);
    } else endHand(next, other, 1);
  } else if (next.step === "envido") {
    next.last = {
      seat,
      kind: action.yes ? "yes" : "no",
      word: next.chain.at(-1) ?? null,
      to: null,
    };
    settleEnvido(next, seat, action.yes);
  } else {
    const raise = next.raise as NonNullable<TrucoState["raise"]>;
    next.last = { seat, kind: action.yes ? "yes" : "no", word: "truco", to: raise.to };
    if (action.yes) {
      next.value = raise.to;
      next.raiser = seat;
      next.raise = null;
      resume(next);
    } else endHand(next, raise.by, next.value);
  }
  return next;
}

export const outcome = (state: TrucoState): RoundOutcome | null =>
  state.winner ? { winner: state.winner } : null;

function shownEnvido(state: TrucoState): TrucoView["envido"] {
  if (!state.envido) return null;
  const { kind, winner, points } = state.envido;
  const said: Record<Seat, number | null> = { p1: null, p2: null };
  if (kind === "won") {
    const first = state.starter,
      second = otherSeat(first);
    const count = envidoOf(state.dealt[first]).count;
    said[first] = count;
    // "Good" says nothing: only a higher count is read out.
    const other = envidoOf(state.dealt[second]).count;
    if (other > count) said[second] = other;
  }
  const cards = kind === "won" && state.phase !== "play" ? envidoOf(state.dealt[winner]).cards : [];
  return { kind, winner, points, said, cards };
}

/** Every field is named: the other hand and its count must never reach this seat. */
export function view(state: TrucoState, seat: Seat): TrucoView {
  const set = SETS[state.rules as Rules];
  return {
    rules: state.rules,
    you: seat,
    turn: state.turn,
    winner: state.winner,
    phase: state.phase,
    step: state.step,
    deal: state.deal,
    starter: state.starter,
    target: set.target,
    hand: [...state.hands[seat]],
    sizes: { p1: state.hands.p1.length, p2: state.hands.p2.length },
    table: { p1: [...state.table.p1], p2: [...state.table.p2] },
    tricks: [...state.tricks],
    vira: state.vira,
    value: state.value,
    raise: state.raise && { ...state.raise },
    chain: [...state.chain],
    asker: state.asker,
    can: calls(state, seat),
    mine: set.envido ? envidoOf(state.dealt[seat]).count : null,
    envido: shownEnvido(state),
    scores: { ...state.scores },
    last: state.last && { ...state.last },
    result: state.result && { ...state.result },
  };
}
