import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { otherSeat, type Seat } from "../../match/seats";
import { COLORS, DECK, face, isAny, worth } from "./deck";
import { act, clone, type Dice, lays } from "./rules";
import type { TintAction, TintState, TintView } from "./types";

const GUESSES = 64;
const CANDIDATES = 12;
const PLAYOUT = 60;

type Lay = Extract<TintAction, { type: "lay" }>;

function best<T>(items: readonly T[], score: (item: T) => number, rng: Dice): T {
  let top = Number.NEGATIVE_INFINITY,
    found: T[] = [];
  for (const item of items) {
    const now = score(item);
    if (now > top) {
      top = now;
      found = [item];
    } else if (now === top) found.push(item);
  }
  return found[found.length > 1 ? rng.int(found.length) : 0] as T;
}

/** Medium's rule: shed points, stay in the colour held most, keep the tricks for when they matter. */
function value(hand: readonly number[], rival: number, move: Lay) {
  const { kind, color } = face(move.card);
  const next = move.color ?? color;
  let score = worth(move.card);
  for (const card of hand) if (card !== move.card && face(card).color === next) score += 3;
  if (kind === "any" || kind === "any3") score -= rival > 2 ? 60 : 0;
  else if (kind !== "number") score += rival <= 3 ? 30 : -12;
  return score;
}

function medium(
  hand: readonly number[],
  top: number,
  color: number,
  drawn: number | null,
  rival: number,
  rng: Dice,
): Lay | null {
  const moves = lays(hand, top, color, drawn);
  return moves.length ? best(moves, (move) => value(hand, rival, move), rng) : null;
}

/** A small seeded generator, so that one guess can bring every move the same luck. */
function dice(seed: number): Dice {
  let state = seed;
  const int = (below: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let mix = Math.imul(state ^ (state >>> 15), 1 | state);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), 61 | mix);
    return Math.floor((((mix ^ (mix >>> 14)) >>> 0) / 4294967296) * below);
  };
  return {
    int,
    shuffle: <T>(items: readonly T[]) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j] as T, out[i] as T];
      }
      return out;
    },
  };
}

/** Plays a guessed deal on with the medium rule for both seats; the points `you` end up ahead. */
function playOut(state: TintState, you: Seat, rng: Dice) {
  for (let step = 0; step < PLAYOUT && state.phase === "play"; step++) {
    const seat = state.turn as Seat;
    const move = medium(
      state.hands[seat],
      state.played.at(-1) as number,
      state.color,
      state.drawn,
      state.hands[otherSeat(seat)].length,
      rng,
    );
    const draws = state.drawn === null && (state.pile.length > 0 || state.played.length > 1);
    act(state, seat, move ?? { type: draws ? "draw" : "pass" }, rng);
  }
  const them = otherSeat(you);
  if (state.result) {
    const { winner, points } = state.result;
    return winner === you ? points : winner === them ? -points : 0;
  }
  const total = (seat: Seat) => state.hands[seat].reduce((sum, card) => sum + worth(card), 0);
  return total(them) - total(you);
}

/** The same face and colour choice plays the same, whichever copy it is. */
const name = (action: TintAction) => {
  if (action.type !== "lay") return action.type;
  const { kind, color, value: number } = face(action.card);
  return `${kind}${color}${number}${action.color}`;
};

/** Hard: guesses the hidden cards and keeps the move that ends furthest ahead over all guesses. */
function sample(view: TintView, legal: readonly TintAction[], rng: Rng): TintAction {
  const you = view.you,
    them = otherSeat(you),
    rival = view.sizes[them];
  const seen = new Set([...view.hand, ...view.played]);
  const unseen = Array.from({ length: DECK }, (_, id) => id).filter((id) => !seen.has(id));
  const lean = (action: TintAction) =>
    action.type === "lay" ? value(view.hand, rival, action) : 0;
  const moves = [...new Map(legal.map((action) => [name(action), action])).values()];
  const lay = moves.filter((move) => move.type === "lay").sort((a, b) => lean(b) - lean(a));
  const rest = moves.filter((move) => move.type !== "lay");
  // Drawing is worth a look only when every card would be better kept.
  const candidates =
    lay[0] && lean(lay[0]) > 0
      ? lay.slice(0, CANDIDATES)
      : [...lay.slice(0, CANDIDATES - rest.length), ...rest];
  if (candidates.length === 1) return candidates[0] as TintAction;
  const guesses = Array.from({ length: GUESSES }, () => {
    const order = rng.shuffle(unseen);
    const theirs = order.slice(0, rival);
    const state: TintState = {
      mode: "friend",
      phase: "play",
      turn: you,
      deal: view.deal,
      starter: view.starter,
      hands: { p1: you === "p1" ? view.hand : theirs, p2: you === "p2" ? view.hand : theirs },
      pile: order.slice(rival),
      played: view.played,
      color: view.color,
      drawn: view.drawn,
      passes: view.last?.kind === "pass" ? 1 : 0,
      actions: 0,
      scores: { p1: 0, p2: 0 },
      last: null,
      result: null,
      winner: null,
    };
    // One seed for each guess, so every move meets the same luck.
    return { state, seed: rng.int(1_000_000_000) };
  });
  return best(
    candidates,
    (move) => {
      let sum = 0;
      for (const { state: guess, seed } of guesses) {
        const state = clone(guess),
          luck = dice(seed);
        act(state, you, move, luck);
        sum += playOut(state, you, luck);
      }
      // The medium rule settles moves that play out alike.
      return sum / GUESSES + lean(move) / 100;
    },
    rng,
  );
}

export const tintBot: Bot<TintView, TintAction> = {
  pick(view, rng, level: BotLevel) {
    if (view.phase === "summary") return { type: "next" };
    const top = view.played.at(-1) as number;
    const moves = lays(view.hand, top, view.color, view.drawn);
    const draws = view.drawn === null && (view.pile > 0 || view.played.length > 1);
    const other: TintAction = { type: draws ? "draw" : "pass" };
    if (!moves.length) return other;
    if (level === 3) return sample(view, [...moves, other], rng);
    const rival = view.sizes[otherSeat(view.you)];
    if (level === 2) return medium(view.hand, top, view.color, view.drawn, rival, rng) as Lay;
    const cards = [...new Set(moves.map((move) => move.card))];
    const card = rng.chance(0.7) ? rng.pick(cards) : best(cards, worth, rng);
    if (!isAny(card)) return { type: "lay", card };
    const held = view.hand.map((c) => face(c).color).filter((c) => c !== null);
    return { type: "lay", card, color: held.length ? rng.pick(held) : rng.int(COLORS) };
  },
};
