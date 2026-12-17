/**
 * The 40-card deck: eight forward cards (1, 2, 3, 5, 6, 8, 10, 12) four times each, three "Back 3",
 * three "Swap" and two "Launch" cards.
 */
export type Card =
  | { readonly kind: "step"; readonly steps: number }
  | { readonly kind: "back" }
  | { readonly kind: "swap" }
  | { readonly kind: "launch" };

export const STEP_VALUES = [1, 2, 3, 5, 6, 8, 10, 12] as const;
export const STEP_COPIES = 4;
export const BACK_COPIES = 3;
export const SWAP_COPIES = 3;
export const LAUNCH_COPIES = 2;
export const DECK_SIZE =
  STEP_VALUES.length * STEP_COPIES + BACK_COPIES + SWAP_COPIES + LAUNCH_COPIES;
/** Pawns may leave the base with a 1 or a 2 as well as with a Launch card. */
export const LAUNCH_STEPS = 2;
/** A "2" earns a second draw, once per turn. */
export const EXTRA_DRAW_STEPS = 2;

/** A short stable label such as "s5", "back", "swap", "launch"; also the key for card counting. */
export const cardKey = (card: Card): string =>
  card.kind === "step" ? `s${card.steps}` : card.kind;

export const sameCard = (a: Card, b: Card): boolean => cardKey(a) === cardKey(b);

/** All 40 cards in a fixed order, ready to shuffle. */
export const buildDeck = (): Card[] => {
  const cards: Card[] = [];
  for (const steps of STEP_VALUES) {
    for (let i = 0; i < STEP_COPIES; i += 1) cards.push({ kind: "step", steps });
  }
  for (let i = 0; i < BACK_COPIES; i += 1) cards.push({ kind: "back" });
  for (let i = 0; i < SWAP_COPIES; i += 1) cards.push({ kind: "swap" });
  for (let i = 0; i < LAUNCH_COPIES; i += 1) cards.push({ kind: "launch" });
  return cards;
};

/** How many of each card key are still unseen, given the public discard pile and the shown card. */
export const unseenCounts = (
  discard: readonly Card[],
  shown: Card | null,
): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  for (const card of buildDeck()) counts.set(cardKey(card), (counts.get(cardKey(card)) ?? 0) + 1);
  for (const card of shown === null ? discard : [...discard, shown]) {
    const key = cardKey(card);
    counts.set(key, Math.max(0, (counts.get(key) ?? 0) - 1));
  }
  return counts;
};

/** One representative of each distinct card (11 kinds), for probability sums. */
export const distinctCards = (): readonly Card[] => {
  const seen = new Set<string>();
  return buildDeck().filter((card) => {
    const key = cardKey(card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
