/**
 * The 81 Tri-Match cards. A card is a whole number 0 to 80 whose four base-3 digits are its
 * features, so a "trio" test is pure arithmetic: a feature is all-same or all-different on three
 * cards exactly when its three digits add up to a multiple of 3.
 */
export const DECK_SIZE = 81;
export const SHAPES = ["crescent", "hexagon", "star"] as const;
export const TINTS = ["coral", "teal", "violet"] as const;
export const FILLS = ["outline", "solid", "striped"] as const;

export type CardId = number;

export interface CardFeatures {
  readonly shape: (typeof SHAPES)[number];
  readonly tint: (typeof TINTS)[number];
  /** 1, 2 or 3 shapes on the card. */
  readonly count: 1 | 2 | 3;
  readonly fill: (typeof FILLS)[number];
}

const digit = (card: CardId, place: number): number => Math.floor(card / 3 ** place) % 3;

export const isCardId = (value: unknown): value is CardId =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < DECK_SIZE;

/** The four features of a card. */
export const featuresOf = (card: CardId): CardFeatures => ({
  shape: SHAPES[digit(card, 0)] as CardFeatures["shape"],
  tint: TINTS[digit(card, 1)] as CardFeatures["tint"],
  count: (digit(card, 2) + 1) as CardFeatures["count"],
  fill: FILLS[digit(card, 3)] as CardFeatures["fill"],
});

/** Card id from its features (the inverse of `featuresOf`). */
export const cardFrom = (features: CardFeatures): CardId =>
  SHAPES.indexOf(features.shape) +
  3 * TINTS.indexOf(features.tint) +
  9 * (features.count - 1) +
  27 * FILLS.indexOf(features.fill);

/** True when every feature is the same on all three cards or different on all three. */
export const isTrio = (a: CardId, b: CardId, c: CardId): boolean => {
  if (a === b || b === c || a === c) return false;
  for (let place = 0; place < 4; place += 1) {
    if ((digit(a, place) + digit(b, place) + digit(c, place)) % 3 !== 0) return false;
  }
  return true;
};

/** Every trio among the cards, as ascending index triples into `cards`. */
export const findTrios = (
  cards: readonly CardId[],
): readonly (readonly [number, number, number])[] => {
  const found: [number, number, number][] = [];
  for (let i = 0; i < cards.length; i += 1) {
    for (let j = i + 1; j < cards.length; j += 1) {
      for (let k = j + 1; k < cards.length; k += 1) {
        if (isTrio(cards[i] as CardId, cards[j] as CardId, cards[k] as CardId))
          found.push([i, j, k]);
      }
    }
  }
  return found;
};

export const hasTrio = (cards: readonly CardId[]): boolean => findTrios(cards).length > 0;
