import { describe, expect, it } from "vitest";
import {
  CARD_SYMBOLS,
  commonSymbols,
  layoutCard,
  makeDeal,
  POOL_SIZE,
  ringCard,
  SCALE_RADIUS,
  SYMBOL_NAMES,
} from "./deal";
import { makeRng } from "./helpers.testkit";
import type { Card } from "./types";

const noOverlap = (card: Card): boolean =>
  card.every((a, i) =>
    card.every(
      (b, j) =>
        i === j ||
        Math.hypot(a.x - b.x, a.y - b.y) >= SCALE_RADIUS[a.scale] + SCALE_RADIUS[b.scale],
    ),
  );

const insideCard = (card: Card): boolean =>
  card.every((p) => Math.hypot(p.x, p.y) + SCALE_RADIUS[p.scale] <= 1);

describe("13 common symbol: the pool", () => {
  it("has 24 different symbols and none of the study's icons", () => {
    expect(POOL_SIZE).toBe(24);
    expect(new Set(SYMBOL_NAMES).size).toBe(24);
    for (const banned of ["clover", "dagger", "feather", "scroll", "bomb", "mushroom", "drop"]) {
      expect(SYMBOL_NAMES).not.toContain(banned);
    }
  });
});

describe("13 common symbol: deals", () => {
  it.each(
    Array.from({ length: 60 }, (_, i) => i + 1),
  )("two cards of eight symbols sharing exactly one (seed %i)", (seed) => {
    const deal = makeDeal(seed, makeRng(seed));
    const { p1, p2 } = deal.cards;
    expect(p1).toHaveLength(CARD_SYMBOLS);
    expect(p2).toHaveLength(CARD_SYMBOLS);
    expect(new Set(p1.map((p) => p.symbol)).size).toBe(8);
    expect(new Set(p2.map((p) => p.symbol)).size).toBe(8);
    expect(commonSymbols(p1, p2)).toEqual([deal.shared]);
    expect(new Set([...p1, ...p2].map((p) => p.symbol)).size).toBe(15);
    for (const card of [p1, p2]) {
      expect(noOverlap(card)).toBe(true);
      expect(insideCard(card)).toBe(true);
      for (const p of card) {
        expect(p.symbol).toBeGreaterThanOrEqual(0);
        expect(p.symbol).toBeLessThan(POOL_SIZE);
        expect([0, 1, 2]).toContain(p.scale);
        expect(p.rotation).toBeGreaterThanOrEqual(0);
        expect(p.rotation).toBeLessThan(360);
      }
    }
  });

  it("looks different on the two cards (own size and angle)", () => {
    let differing = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const { cards, shared } = makeDeal(seed, makeRng(seed));
      const a = cards.p1.find((p) => p.symbol === shared);
      const b = cards.p2.find((p) => p.symbol === shared);
      if (a && b && (a.rotation !== b.rotation || a.scale !== b.scale)) differing += 1;
    }
    expect(differing).toBe(40);
  });

  it("is the same deal for the same seed and index", () => {
    expect(makeDeal(3, makeRng(9))).toEqual(makeDeal(3, makeRng(9)));
    expect(makeDeal(3, makeRng(9))).not.toEqual(makeDeal(3, makeRng(10)));
  });

  it("alternates which generated card seat 1 gets", () => {
    const odd = makeDeal(1, makeRng(4));
    const even = makeDeal(2, makeRng(4));
    expect(odd.cards.p1).toEqual(even.cards.p2);
    expect(odd.cards.p2).toEqual(even.cards.p1);
  });
});

describe("13 common symbol: card layout", () => {
  it("refuses a card that is not eight symbols", () => {
    expect(() => layoutCard([1, 2, 3], makeRng(1))).toThrow(/holds 8 symbols, got 3/);
  });

  it("falls back to the ring layout when scattering cannot place everything", () => {
    const card = layoutCard([0, 1, 2, 3, 4, 5, 6, 7], makeRng(2), 0);
    expect(card.map((p) => p.symbol)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(noOverlap(card)).toBe(true);
    expect(insideCard(card)).toBe(true);
  });

  it("builds a ring card that never overlaps and stays inside", () => {
    const card = ringCard([8, 9, 10, 11, 12, 13, 14, 15], makeRng(3));
    expect(noOverlap(card)).toBe(true);
    expect(insideCard(card)).toBe(true);
    expect(card[7]).toMatchObject({ x: 0, y: 0 });
  });
});
