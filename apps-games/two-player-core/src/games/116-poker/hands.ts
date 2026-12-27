export const ranks = [
  "High card",
  "One pair",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
];
export const rank = (c: number) => (c % 13) + 2;
export const suit = (c: number) => Math.floor(c / 13);
function five(cards: number[]) {
  const values = cards.map(rank).sort((a, b) => b - a);
  const unique = [...new Set(values)];
  const count = (r: number) => values.filter((v) => v === r).length;
  const groups = [...unique].sort((a, b) => count(b) - count(a));
  const a = count(groups[0] ?? 0),
    b = count(groups[1] ?? 0);
  const flush = cards.every((c) => suit(c) === suit(cards[0] ?? 0));
  const high = unique[0] ?? 0;
  const straight =
    unique.length === 5 && (high - 4 === unique[4] ? high : unique.join() === "14,5,4,3,2" ? 5 : 0);
  const type =
    straight && flush
      ? 8
      : a === 4
        ? 7
        : a === 3 && b === 2
          ? 6
          : flush
            ? 5
            : straight
              ? 4
              : a === 3
                ? 3
                : b === 2
                  ? 2
                  : a === 2
                    ? 1
                    : 0;
  const kickers = straight ? [straight] : groups;
  const score = [0, 1, 2, 3, 4].reduce((n, i) => n * 15 + (kickers[i] ?? 0), type);
  return {
    score,
    type,
    cards,
    label: type === 8 && high === 14 && straight === 14 ? "Royal flush" : ranks[type],
  };
}
export function best(cards: number[]) {
  let result = five(cards.slice(0, 5));
  function visit(start: number, chosen: number[]) {
    if (chosen.length === 5) {
      const hand = five(chosen);
      if (hand.score > result.score) result = hand;
      return;
    }
    for (let i = start; i <= cards.length - 5 + chosen.length; i++) {
      const c = cards[i];
      if (c !== undefined) visit(i + 1, [...chosen, c]);
    }
  }
  if (cards.length > 5) visit(0, []);
  return result;
}
