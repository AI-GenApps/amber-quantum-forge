import { type GameState, type Move, makeCard, rankOf, suitOf } from "@web-games/solitaire-core";
import { moveSource, moveTarget, movingCard, parsePile } from "../table/input";

const RANK_WORDS = [
  "Ace",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "Jack",
  "Queen",
  "King",
] as const;
const SUIT_WORDS = ["clubs", "diamonds", "hearts", "spades"] as const;

export const cardLabel = (card: number): string =>
  `${RANK_WORDS[rankOf(card) - 1] ?? "?"} of ${SUIT_WORDS[suitOf(card)] ?? "?"}`;

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const listCards = (cards: readonly number[], limit = 6): string => {
  const tail = cards.slice(-limit);
  const text = tail.map(cardLabel).join(", ");
  return cards.length > limit ? `${cards.length - limit} more below, then ${text}` : text;
};

export const redealsLeft = (state: GameState): number | null =>
  state.options.variant === "klondike" && state.options.redeals !== null
    ? Math.max(0, state.options.redeals - state.passes)
    : null;

const redealsText = (state: GameState): string => {
  const left = redealsLeft(state);
  return left === null ? "" : `, ${plural(left, "redeal", "redeals")} left`;
};

export const pileLabel = (state: GameState, id: string): string => {
  const { kind, n } = parsePile(id);
  if (kind === "stock") {
    const isSpider = state.options.variant === "spider";
    const rows = Math.floor(state.stock.length / 10);
    return isSpider
      ? `Stock: ${plural(rows, "row", "rows")} left to deal`
      : `Stock: ${plural(state.stock.length, "card", "cards")}${redealsText(state)}${state.stock.length === 0 ? ", tap to turn the waste over" : ""}`;
  }
  if (kind === "waste") {
    const top = state.waste[state.waste.length - 1];
    return top === undefined ? "Waste: empty" : `Waste: ${cardLabel(top)} on top`;
  }
  if (kind === "c") {
    const card = state.cells[n];
    return card === undefined || card < 0
      ? `Free cell ${n + 1}: empty`
      : `Free cell ${n + 1}: ${cardLabel(card)}`;
  }
  if (kind === "f") {
    if (state.options.variant === "spider") return `Completed run ${n + 1}`;
    const rank = state.foundation[n] ?? 0;
    const suit = SUIT_WORDS[n] ?? "";
    return rank === 0
      ? `Foundation for ${suit}: empty`
      : `Foundation for ${suit}: ${cardLabel(makeCard(n, rank))} on top`;
  }
  const pile = state.tableau[n] ?? [];
  const down = state.down[n] ?? 0;
  if (pile.length === 0) return `Column ${n + 1}: empty`;
  const up = pile.slice(down);
  const hidden = down > 0 ? `${plural(down, "face-down card", "face-down cards")}, ` : "";
  return `Column ${n + 1}: ${hidden}face-up ${listCards(up)}`;
};

const placeLabel = (id: string): string => {
  const parsed = parsePile(id);
  if (parsed.kind === "t") return `column ${parsed.n + 1}`;
  if (parsed.kind === "c") return `free cell ${parsed.n + 1}`;
  if (parsed.kind === "f") return "the foundation";
  return parsed.kind === "waste" ? "the waste" : "the stock";
};

export const moveText = (before: GameState, m: Move): string => {
  if (m.kind === "draw") {
    return before.options.variant === "spider" ? "Dealt a new row" : "Turned over from the stock";
  }
  if (m.kind === "recycle") return "Turned the waste back into the stock";
  const card = movingCard(before, m);
  const what = card === undefined ? "Card" : cardLabel(card);
  const subject = m.kind === "tt" && m.count > 1 ? `${m.count} cards starting with ${what}` : what;
  const target = moveTarget(before, m);
  return `Moved ${subject} from ${placeLabel(moveSource(m))} to ${target ? placeLabel(target) : "another pile"}`;
};
