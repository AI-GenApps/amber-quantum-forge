/**
 * The pack's own playing cards. Four original suits instead of the classic ones, each with a
 * ranked run from 1 up. Games with their own cards (numbers, effects) define their own card type
 * and still use `Deck`; the card faces draw `PipCard`s and generic `FaceSpec`s.
 */
export const PIP_SUITS = ["sun", "moon", "leaf", "wave"] as const;
export type PipSuit = (typeof PIP_SUITS)[number];

export const PIP_SUIT_NAMES: Readonly<Record<PipSuit, string>> = {
  sun: "Sun",
  moon: "Moon",
  leaf: "Leaf",
  wave: "Wave",
};

export interface PipCard {
  readonly suit: PipSuit;
  /** 1 (lowest) up to the deck's top rank. */
  readonly rank: number;
}

/** One card of each suit and rank, suits in `PIP_SUITS` order. */
export const createPipCards = (ranksPerSuit = 10): PipCard[] => {
  if (!Number.isInteger(ranksPerSuit) || ranksPerSuit < 1 || ranksPerSuit > 13) {
    throw new RangeError(`createPipCards: ranks per suit must be 1 to 13, got ${ranksPerSuit}`);
  }
  return PIP_SUITS.flatMap((suit) =>
    Array.from({ length: ranksPerSuit }, (_, i) => ({ suit, rank: i + 1 })),
  );
};

export const pipKey = (card: PipCard): string => `${card.suit}${card.rank}`;
export const samePip = (a: PipCard, b: PipCard): boolean => a.suit === b.suit && a.rank === b.rank;
export const pipLabel = (card: PipCard): string => `${PIP_SUIT_NAMES[card.suit]} ${card.rank}`;

/** Orders by rank, then by suit order. Negative when `a` is lower. */
export const comparePips = (a: PipCard, b: PipCard): number =>
  a.rank - b.rank || PIP_SUITS.indexOf(a.suit) - PIP_SUITS.indexOf(b.suit);
