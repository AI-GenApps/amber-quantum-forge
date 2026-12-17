import type { Rng } from "@web-games/kit";

/**
 * A deck as plain data: a draw pile (top card first) and a discard pile. Every operation returns a
 * new deck and takes the seeded generator it needs, so the same seed and the same moves always
 * give the same cards, and a saved state replays exactly.
 */
export interface Deck<C> {
  readonly draw: readonly C[];
  readonly discard: readonly C[];
}

/** A shuffled deck of `cards`; the input list is not changed. */
export const createDeck = <C>(cards: readonly C[], rng: Rng): Deck<C> => ({
  draw: rng.shuffle(cards),
  discard: [],
});

/** A deck in the given order, top card first, for tests and scripted setups. */
export const stackedDeck = <C>(cards: readonly C[]): Deck<C> => ({ draw: cards, discard: [] });

export const cardsLeft = (deck: Deck<unknown>): number => deck.draw.length + deck.discard.length;

/** Shuffles the discard pile back under the draw pile. */
export const recycle = <C>(deck: Deck<C>, rng: Rng): Deck<C> => ({
  draw: [...deck.draw, ...rng.shuffle(deck.discard)],
  discard: [],
});

export interface DrawResult<C> {
  /** The cards drawn, first drawn first. Fewer than asked when the deck ran out. */
  readonly cards: readonly C[];
  readonly deck: Deck<C>;
}

/**
 * Draws up to `count` cards. When the draw pile is empty the discard pile is shuffled into a new
 * one (using `rng`); when both are empty the result simply has fewer cards.
 */
export const drawCards = <C>(deck: Deck<C>, count: number, rng: Rng): DrawResult<C> => {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`drawCards: count must be a whole number of 0 or more, got ${count}`);
  }
  let current = deck;
  const cards: C[] = [];
  while (cards.length < count) {
    if (current.draw.length === 0) {
      if (current.discard.length === 0) break;
      current = recycle(current, rng);
    }
    const take = Math.min(count - cards.length, current.draw.length);
    cards.push(...current.draw.slice(0, take));
    current = { draw: current.draw.slice(take), discard: current.discard };
  }
  return { cards, deck: current };
};

/** The next card without drawing it (recycling is not applied). */
export const peekTop = <C>(deck: Deck<C>): C | undefined => deck.draw[0];

export const discardCards = <C>(deck: Deck<C>, cards: readonly C[]): Deck<C> => ({
  draw: deck.draw,
  discard: [...deck.discard, ...cards],
});

/** Puts cards on top of the draw pile, the first of `cards` on top. */
export const putOnTop = <C>(deck: Deck<C>, cards: readonly C[]): Deck<C> => ({
  draw: [...cards, ...deck.draw],
  discard: deck.discard,
});
