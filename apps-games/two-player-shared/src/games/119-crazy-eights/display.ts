import type { ContestView } from "@repo/duo-protocol/table";
import { rank, suit } from "@web-games/two-player-core/kits/card";
export type EightsView = Extract<ContestView, { game: "crazy-eights" }>;
export const suits = ["Spades", "Hearts", "Diamonds", "Clubs"];
export function label(id: number) {
  const r = rank(id);
  return (["Jack", "Queen", "King", "Ace"][r - 11] ?? r) + " of " + suits[suit(id)];
}
export function lastMove(v: EightsView, name: (n: number) => string) {
  const last = v.last;
  if (!last) return "Match suit or rank · Eights are wild";
  const action =
    last.type === "play"
      ? "played " + label(v.top)
      : last.type === "draw"
        ? "drew a card"
        : "passed";
  return name(last.seat) + " " + action;
}
