import type { Rng } from "@web-games/kit";
import { createDeck, discardCards, drawCards, recycle } from "../kits/card";
import { rank, suit } from "../kits/card/standard";

export type EightsAction =
  | { type: "draw" }
  | { type: "pass" }
  | { type: "play"; card: number; suit?: number | undefined };
type Last = { seat: number; type: EightsAction["type"] };
export function newEights(seats: number[], rng: Rng) {
  let deck = createDeck(
    Array.from({ length: 52 }, (_, i) => i),
    rng,
  );
  const rows = seats.map((seat) => {
    const hand = drawCards(deck, seats.length === 2 ? 7 : 5, rng);
    deck = hand.deck;
    return { seat, cards: [...hand.cards] };
  });
  const top = deck.draw.find((id) => rank(id) !== 8)!;
  const rest = deck.draw.filter((id) => id !== top);
  deck = { draw: deck.draw[0] === top ? rest : rng.shuffle(rest), discard: [] };
  return {
    game: "crazy-eights" as const,
    seats,
    order: [...seats],
    attempt: 0,
    turn: seats[0] as number | null,
    winner: null as number | null,
    rows,
    deck,
    top,
    suit: suit(top),
    drawn: null as number | null,
    passes: 0,
    last: null as Last | null,
  };
}
type State = ReturnType<typeof newEights>;
export function matchesEight(v: Pick<State, "top" | "suit" | "drawn">, card: number) {
  return (
    (v.drawn === null || v.drawn === card) &&
    (rank(card) === 8 || rank(card) === rank(v.top) || suit(card) === v.suit)
  );
}
export function handValue(cards: number[]) {
  return cards.reduce((sum, id) => {
    const r = rank(id);
    return sum + (r === 14 ? 1 : r === 8 ? 50 : Math.min(10, r));
  }, 0);
}
function leaders(c: State) {
  const values = c.rows.map((p) => handValue(p.cards));
  const low = Math.min(...values);
  return c.seats.filter((_, i) => values[i] === low);
}
export function playEight(c: State, a: EightsAction, rng: Rng) {
  const seat = c.turn;
  if (seat === null) return false;
  const cards = c.rows.find((p) => p.seat === seat)!.cards;
  if (a.type === "draw") {
    if (c.drawn !== null || !c.deck.draw.length) return false;
    const take = drawCards(c.deck, 1, rng);
    c.drawn = take.cards[0]!;
    cards.push(c.drawn);
    c.deck = take.deck;
    c.passes = 0;
  } else if (a.type === "pass") {
    if (c.drawn === null && c.deck.draw.length) return false;
    if (c.drawn === null) c.passes++;
  } else {
    const index = cards.indexOf(a.card);
    if (index < 0 || !matchesEight(c, a.card)) return false;
    if (
      rank(a.card) === 8
        ? !Number.isInteger(a.suit) || a.suit! < 0 || a.suit! > 3
        : a.suit !== undefined
    )
      return false;
    cards.splice(index, 1);
    c.deck = discardCards(c.deck, [c.top]);
    c.top = a.card;
    c.suit = a.suit ?? suit(a.card);
    c.passes = 0;
  }
  if (!c.deck.draw.length && c.deck.discard.length) c.deck = recycle(c.deck, rng);
  c.last = { seat, type: a.type };
  if (a.type === "draw") return true;
  c.drawn = null;
  if (!cards.length || c.passes === c.seats.length) {
    c.order = leaders(c);
    c.winner = c.order.length === 1 ? c.order[0]! : null;
    c.turn = null;
  } else c.turn = c.seats[(c.seats.indexOf(seat) + 1) % c.seats.length]!;
  return true;
}
export function eightsView(c: State, seat?: number) {
  const { game, seats, order, turn, winner, attempt, top, suit, last } = c;
  return {
    game,
    seats,
    order,
    turn,
    winner,
    attempt,
    top,
    suit,
    last,
    stock: c.deck.draw.length,
    hand:
      c.rows
        .find((p) => p.seat === seat)
        ?.cards.slice()
        .sort((a, b) => a - b) ?? null,
    drawn: seat === turn ? c.drawn : null,
    rows: c.rows.map((p) => ({
      seat: p.seat,
      count: p.cards.length,
      value: turn === null ? handValue(p.cards) : null,
    })),
  };
}
export function validEights(c: State) {
  const { draw, discard } = c.deck;
  const all = [c.top, ...draw, ...discard, ...c.rows.flatMap((p) => p.cards)];
  const ended = c.rows.some((p) => !p.cards.length) || c.passes === c.seats.length;
  return (
    all.length === 52 &&
    new Set(all).size === 52 &&
    all.every((n) => Number.isInteger(n) && n >= 0 && n < 52) &&
    (rank(c.top) === 8 || c.suit === suit(c.top)) &&
    (draw.length > 0 || discard.length === 0) &&
    Number.isInteger(c.passes) &&
    c.passes >= 0 &&
    c.passes <= c.seats.length &&
    (!c.passes || (!draw.length && c.last?.type === "pass")) &&
    (c.drawn !== null) === (c.last?.type === "draw") &&
    (c.drawn === null ||
      (c.last?.seat === c.turn &&
        c.rows.find((p) => p.seat === c.turn)?.cards.at(-1) === c.drawn)) &&
    (c.turn === null) === ended &&
    c.order.join() === (ended ? leaders(c) : c.seats).join()
  );
}
