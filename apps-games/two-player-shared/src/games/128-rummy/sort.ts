import { bestGroups, type Grouping, total } from "@web-games/two-player-core/games/128-rummy";

/**
 * How a hand is laid out. With eight cards it is the best seven, and the eighth joins the loose
 * ones: the card that would go is the one that leaves the fewest points.
 */
export function arrange(hand: readonly number[]): Grouping & { spare: number | null } {
  if (hand.length <= 7) return { ...bestGroups(hand), spare: null };
  let best: (Grouping & { spare: number }) | null = null;
  for (const spare of hand) {
    const found = { ...bestGroups(hand.filter((card) => card !== spare)), spare };
    const better =
      !best ||
      found.points < best.points ||
      (found.points === best.points && total([spare]) > total([best.spare]));
    if (better) best = found;
  }
  const { groups, loose, points, spare } = best!;
  return { groups, loose: [...loose, spare].sort(byRank), points, spare };
}

const byRank = (a: number, b: number) => (a % 10) - (b % 10) || a - b;

/** Suit by suit, each from ace to king: card ids are already in that order. */
export const bySuit = (cards: readonly number[]) => [...cards].sort((a, b) => a - b);

/** The card to put down when closing: seven in a run first, else the fewest loose points. */
export function closer(hand: readonly number[], allowed: readonly number[]) {
  let best = allowed[0]!,
    least = Number.POSITIVE_INFINITY;
  for (const card of allowed) {
    const rest = bestGroups(hand.filter((other) => other !== card));
    const loose = rest.groups[0]?.length === 7 && rest.groups[0].every(follows) ? -1 : rest.points;
    if (loose < least) {
      least = loose;
      best = card;
    }
  }
  return best;
}

const follows = (card: number, i: number, group: readonly number[]) => card === group[0]! + i;
