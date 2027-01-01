import type { ContestView } from "@repo/duo-protocol/table";
import { rank, suit } from "@web-games/two-player-core/kits/card";
import { fill } from "../../i18n";
import { text } from "./messages";
export type EightsView = Extract<ContestView, { game: "crazy-eights" }>;
export function label(id: number) {
  const r = rank(id);
  return fill(text.card, { rank: text.faces[r - 11] ?? r, suit: text.suits[suit(id)]! });
}
export function lastMove(v: EightsView, name: (n: number) => string) {
  const last = v.last;
  if (!last) return text.hint;
  const line =
    last.type === "play" ? text.played : last.type === "draw" ? text.drewCard : text.passed;
  return fill<string>(line, { name: name(last.seat), card: label(v.top) } as never);
}
