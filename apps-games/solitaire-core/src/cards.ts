export const RANK_NAMES = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
] as const;
export const SUIT_NAMES = ["clubs", "diamonds", "hearts", "spades"] as const;
export const SUIT_LETTERS = ["C", "D", "H", "S"] as const;
export const KING = 13;

export const makeCard = (suit: number, rank: number, copy = 0): number =>
  copy * 52 + suit * 13 + rank - 1;

export const suitOf = (card: number): number => Math.floor(card / 13) % 4;
export const rankOf = (card: number): number => (card % 13) + 1;
export const copyOf = (card: number): number => Math.floor(card / 52);

export const isRedSuit = (suit: number): boolean => suit === 1 || suit === 2;
export const isRed = (card: number): boolean => isRedSuit(suitOf(card));

export const cardName = (card: number): string =>
  `${RANK_NAMES[rankOf(card) - 1] ?? "?"}${SUIT_LETTERS[suitOf(card)] ?? "?"}`;

export const stacksOnAlternating = (card: number, onto: number): boolean =>
  rankOf(onto) === rankOf(card) + 1 && isRed(card) !== isRed(onto);

export const stacksOnSameSuit = (card: number, onto: number): boolean =>
  rankOf(onto) === rankOf(card) + 1 && suitOf(card) === suitOf(onto);

export const buildsAlternating = (pile: readonly number[], from: number): boolean => {
  for (let i = from; i < pile.length - 1; i++) {
    if (!stacksOnAlternating(pile[i + 1] as number, pile[i] as number)) return false;
  }
  return true;
};

export const buildsSameSuit = (pile: readonly number[], from: number): boolean => {
  for (let i = from; i < pile.length - 1; i++) {
    if (!stacksOnSameSuit(pile[i + 1] as number, pile[i] as number)) return false;
  }
  return true;
};

export const alternatingRunLength = (pile: readonly number[], down: number): number => {
  let length = pile.length > down ? 1 : 0;
  while (
    length > 0 &&
    pile.length - length - 1 >= down &&
    stacksOnAlternating(
      pile[pile.length - length] as number,
      pile[pile.length - length - 1] as number,
    )
  ) {
    length++;
  }
  return length;
};

export const sameSuitRunLength = (pile: readonly number[], down: number): number => {
  let length = pile.length > down ? 1 : 0;
  while (
    length > 0 &&
    pile.length - length - 1 >= down &&
    stacksOnSameSuit(pile[pile.length - length] as number, pile[pile.length - length - 1] as number)
  ) {
    length++;
  }
  return length;
};
