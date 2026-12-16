import { describe, expect, it } from "vitest";
import {
  cardsLeft,
  createDeck,
  discardCards,
  drawCards,
  peekTop,
  putOnTop,
  recycle,
  stackedDeck,
} from "../deck";
import {
  comparePips,
  createPipCards,
  PIP_SUITS,
  type PipCard,
  pipKey,
  pipLabel,
  samePip,
} from "../pips";

const { createRng } = await import("@web-games/kit");

const numbers = Array.from({ length: 10 }, (_, i) => i + 1);

describe("seeded deck", () => {
  it("shuffles with the seeded rng: same seed, same order; input untouched", () => {
    const a = createDeck(numbers, createRng(4));
    const b = createDeck(numbers, createRng(4));
    const c = createDeck(numbers, createRng(5));
    expect(a).toEqual(b);
    expect(a.draw).not.toEqual(c.draw);
    expect([...a.draw].sort((x, y) => x - y)).toEqual(numbers);
    expect(numbers).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
    expect(cardsLeft(a)).toBe(10);
  });

  it("draws from the top and leaves the old deck alone", () => {
    const deck = stackedDeck([1, 2, 3, 4]);
    const { cards, deck: next } = drawCards(deck, 3, createRng(1));
    expect(cards).toEqual([1, 2, 3]);
    expect(next.draw).toEqual([4]);
    expect(deck.draw).toEqual([1, 2, 3, 4]);
    expect(peekTop(next)).toBe(4);
    expect(drawCards(deck, 0, createRng(1)).cards).toEqual([]);
  });

  it("recycles the discard pile when the draw pile runs out", () => {
    const rng = createRng(9);
    let deck = stackedDeck([1, 2]);
    const first = drawCards(deck, 2, rng);
    deck = discardCards(first.deck, first.cards);
    expect(deck.draw).toEqual([]);
    const second = drawCards(deck, 3, rng);
    expect(second.cards).toHaveLength(2);
    expect([...second.cards].sort()).toEqual([1, 2]);
    expect(cardsLeft(second.deck)).toBe(0);
    const mixed = drawCards({ draw: [7], discard: [1, 2, 3] }, 3, createRng(2));
    expect(mixed.cards[0]).toBe(7);
    expect(mixed.cards).toHaveLength(3);
    expect(mixed.deck.discard).toEqual([]);
  });

  it("recycling is deterministic for a seed", () => {
    const start = { draw: [] as number[], discard: numbers };
    expect(recycle(start, createRng(3)).draw).toEqual(recycle(start, createRng(3)).draw);
    expect(recycle(start, createRng(3)).discard).toEqual([]);
  });

  it("puts cards on top and rejects a bad draw count", () => {
    const deck = putOnTop(stackedDeck([5]), [1, 2]);
    expect(deck.draw).toEqual([1, 2, 5]);
    expect(peekTop(stackedDeck([]))).toBeUndefined();
    expect(() => drawCards(deck, -1, createRng(1))).toThrow(RangeError);
    expect(() => drawCards(deck, 1.5, createRng(1))).toThrow(RangeError);
  });
});

describe("pip cards", () => {
  it("makes one card per suit and rank, with original suits", () => {
    const cards = createPipCards(10);
    expect(cards).toHaveLength(40);
    expect(new Set(cards.map(pipKey)).size).toBe(40);
    expect(PIP_SUITS).toEqual(["sun", "moon", "leaf", "wave"]);
    expect(createPipCards()).toHaveLength(40);
    expect(() => createPipCards(0)).toThrow(RangeError);
    expect(() => createPipCards(14)).toThrow(RangeError);
  });

  it("compares, labels and matches cards", () => {
    const low: PipCard = { suit: "wave", rank: 2 };
    const high: PipCard = { suit: "sun", rank: 9 };
    expect(comparePips(low, high)).toBeLessThan(0);
    expect(comparePips({ suit: "moon", rank: 2 }, low)).toBeLessThan(0);
    expect(comparePips(low, low)).toBe(0);
    expect(pipLabel(high)).toBe("Sun 9");
    expect(samePip(low, { suit: "wave", rank: 2 })).toBe(true);
    expect(samePip(low, high)).toBe(false);
  });
});
