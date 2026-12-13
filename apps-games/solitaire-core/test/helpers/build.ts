import { makeCard, RANK_NAMES, SUIT_LETTERS } from "../../src/cards";
import { EMPTY_CELL, type GameOptions, type GameState } from "../../src/types";

export const c = (text: string, copy = 0): number => {
  const suit = SUIT_LETTERS.indexOf(text.slice(-1) as (typeof SUIT_LETTERS)[number]);
  const rank = RANK_NAMES.indexOf(text.slice(0, -1) as (typeof RANK_NAMES)[number]) + 1;
  if (suit < 0 || rank < 1) throw new Error(`bad card ${text}`);
  return makeCard(suit, rank, copy);
};

export const cards = (text: string): number[] =>
  text.trim() === ""
    ? []
    : text
        .trim()
        .split(/\s+/)
        .map((part) => c(part));

export interface Board {
  readonly tableau?: readonly string[];
  readonly down?: readonly number[];
  readonly stock?: string;
  readonly waste?: string;
  readonly foundation?: readonly number[];
  readonly cells?: readonly (string | null)[];
  readonly passes?: number;
  readonly score?: number;
}

const PILES = { klondike: 7, spider: 10, freecell: 8 } as const;

export const board = (options: GameOptions, spec: Board): GameState => {
  const count = PILES[options.variant];
  const tableau = Array.from({ length: count }, (_, i) => cards(spec.tableau?.[i] ?? ""));
  const down = Array.from({ length: count }, (_, i) => spec.down?.[i] ?? 0);
  const foundation =
    options.variant === "spider" ? (spec.foundation ?? []) : (spec.foundation ?? [0, 0, 0, 0]);
  const cells =
    options.variant === "freecell"
      ? Array.from({ length: 4 }, (_, i) => {
          const text = spec.cells?.[i];
          return text === undefined || text === null ? EMPTY_CELL : c(text);
        })
      : [];
  return {
    options,
    tableau,
    down,
    stock: cards(spec.stock ?? ""),
    waste: cards(spec.waste ?? ""),
    foundation,
    cells,
    moves: 0,
    score: spec.score ?? 0,
    passes: spec.passes ?? 0,
  };
};
