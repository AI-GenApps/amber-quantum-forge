import { createRng } from "@web-games/kit/rng";
import { expect, test } from "vitest";
import { rank, suit } from "../kits/card";
import { handValue, matchesEight, newEights, playEight, validEights } from "./eights";

for (const n of [2, 3, 4, 5])
  test(n + " seats finish 500 random games with every card accounted for", () => {
    const seats = Array.from({ length: n }, (_, i) => i + 1);
    for (let seed = 0; seed < 500; seed++) {
      const rng = createRng(seed);
      const c = newEights(seats, rng);
      expect(c.rows.every((p) => p.cards.length === (n === 2 ? 7 : 5))).toBe(true);
      expect(rank(c.top)).not.toBe(8);
      expect(c.turn).toBe(1);
      for (let i = 0; c.turn !== null && i < 2000; i++) {
        if (!validEights(c)) throw Error("Lost card at " + seed + "/" + i);
        const hand = c.rows.find((p) => p.seat === c.turn)!.cards;
        const options = hand.filter(
          (id) =>
            (c.drawn === null || c.drawn === id) &&
            (rank(id) === 8 || rank(id) === rank(c.top) || suit(id) === c.suit),
        );
        const card = rng.shuffle(options)[0];
        const next =
          card !== undefined && rng.range(0, 9) > 0
            ? { type: "play" as const, card, suit: rank(card) === 8 ? rng.range(0, 3) : undefined }
            : c.drawn === null && c.deck.draw.length
              ? { type: "draw" as const }
              : { type: "pass" as const };
        if (!playEight(c, next, rng)) throw Error("Illegal move at " + seed + "/" + i);
      }
      expect(c.turn).toBeNull();
      expect(validEights(c)).toBe(true);
      expect(c.rows.find((p) => p.seat === c.winner)?.cards).toEqual([]);
      expect(playEight(c, { type: "draw" }, rng)).toBe(false);
    }
  });
test("match rank or suit, require a wild declaration and follow the chosen suit", () => {
  const rng = createRng(7),
    c = newEights([1, 2], rng);
  c.top = 0;
  c.suit = 0;
  c.rows[0]!.cards = [1, 13, 14, 6];
  expect(c.rows[0]!.cards.map((id) => matchesEight(c, id))).toEqual([true, true, false, true]);
  for (const a of [
    { card: 14 },
    { card: 2 },
    { card: 6 },
    { card: 6, suit: 4 },
    { card: 1, suit: 2 },
  ])
    expect(playEight(c, { type: "play", ...a }, rng)).toBe(false);
  expect(playEight(c, { type: "play", card: 6, suit: 2 }, rng)).toBe(true);
  expect([0, 13, 26, 32, 45].map((id) => matchesEight(c, id))).toEqual([
    false,
    false,
    true,
    true,
    true,
  ]);
  expect(c.turn).toBe(2);
});
test("drawing is optional, locks previous matches and permits only the new card or a pass", () => {
  const rng = createRng(8),
    c = newEights([1, 2], rng);
  c.rows[0]!.cards = [6, 1];
  c.deck = { draw: [19], discard: [4, 7] };
  const top = c.top;
  expect(playEight(c, { type: "pass" }, rng)).toBe(false);
  expect(playEight(c, { type: "draw" }, rng)).toBe(true);
  expect(c.deck.draw.slice().sort()).toEqual([4, 7]);
  expect(c.top).toBe(top);
  expect(c.turn).toBe(1);
  expect(playEight(c, { type: "draw" }, rng)).toBe(false);
  expect(playEight(c, { type: "play", card: 6, suit: 1 }, rng)).toBe(false);
  const copy = structuredClone(c);
  expect(playEight(copy, { type: "pass" }, rng)).toBe(true);
  expect(copy.turn).toBe(2);
  expect(playEight(c, { type: "play", card: 19, suit: 1 }, rng)).toBe(true);
  expect(c.drawn).toBeNull();
});
test("only consecutive dry passes settle by low total, including tied lows", () => {
  expect(handValue([6, 8, 9, 10, 11, 12, 0])).toBe(93);
  for (const tie of [true, false]) {
    const rng = createRng(9),
      c = newEights([1, 2, 3], rng);
    c.deck = { draw: [], discard: [] };
    c.rows[0]!.cards = [12, 0];
    c.rows[1]!.cards = [tie ? 1 : 2];
    c.rows[2]!.cards = [6];
    expect(playEight(c, { type: "draw" }, rng)).toBe(false);
    for (const seat of c.seats) {
      expect(c.turn).toBe(seat);
      expect(playEight(c, { type: "pass" }, rng)).toBe(true);
    }
    expect(c.turn).toBeNull();
    expect(c.winner).toBe(tie ? null : 1);
    expect(c.order).toEqual(tie ? [1, 2] : [1]);
  }
});
test("playing after a dry pass restarts the stock and a final eight wins", () => {
  const rng = createRng(1),
    c = newEights([1, 2], rng);
  c.deck = { draw: [], discard: [] };
  c.rows[1]!.cards = [6, 9];
  c.rows[0]!.cards = [19];
  const top = c.top;
  expect(playEight(c, { type: "pass" }, rng)).toBe(true);
  expect(playEight(c, { type: "play", card: 6, suit: 0 }, rng)).toBe(true);
  expect(c.deck.draw).toEqual([top]);
  expect(c.passes).toBe(0);
  expect(playEight(c, { type: "play", card: 19, suit: 3 }, rng)).toBe(true);
  expect(c.winner).toBe(1);
});
