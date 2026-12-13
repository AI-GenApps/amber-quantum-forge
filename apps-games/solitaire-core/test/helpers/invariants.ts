import { allCards } from "../../src/game";
import type { GameState } from "../../src/types";

export const deckSize = (state: GameState): number =>
  state.options.variant === "spider" ? 104 : 52;

export const completedCards = (state: GameState): number[] => {
  if (state.options.variant === "spider") return [];
  const out: number[] = [];
  state.foundation.forEach((rank, suit) => {
    for (let r = 1; r <= rank; r++) out.push(suit * 13 + r - 1);
  });
  return out;
};

export const problems = (state: GameState): string[] => {
  const found: string[] = [];
  const spider = state.options.variant === "spider";
  const cards = [...allCards(state), ...completedCards(state)];
  const expected = deckSize(state) - (spider ? state.foundation.length * 13 : 0);
  if (cards.length !== expected) found.push(`card count ${cards.length} != ${expected}`);
  if (!spider && new Set(cards).size !== cards.length) found.push("duplicate card");
  if (spider) {
    const tally = new Map<number, number>();
    for (const card of cards) tally.set(card, (tally.get(card) ?? 0) + 1);
    for (const [, count] of tally) if (count > 1) found.push("duplicate spider card");
  }
  state.tableau.forEach((pile, i) => {
    const down = state.down[i] as number;
    if (down < 0 || down > pile.length) found.push(`pile ${i} down ${down} of ${pile.length}`);
    if (pile.length > 0 && down >= pile.length) found.push(`pile ${i} has no face-up card`);
    if (pile.length === 0 && down !== 0) found.push(`empty pile ${i} has down ${down}`);
  });
  if (spider) {
    for (const suit of state.foundation) if (suit < 0 || suit > 3) found.push("bad run suit");
    if (state.foundation.length > 8) found.push("too many runs");
  } else {
    state.foundation.forEach((rank) => {
      if (rank < 0 || rank > 13) found.push("bad foundation rank");
    });
  }
  if (state.score < 0) found.push("negative score");
  return found;
};
