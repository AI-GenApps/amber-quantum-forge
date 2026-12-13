import {
  buildsAlternating,
  buildsSameSuit,
  type GameState,
  legalMoves,
  type Move,
  suitOf,
} from "@web-games/solitaire-core";
import { overlapArea, type Rect, rectContains } from "./layout";

export interface Source {
  readonly pile: string;
  /** Index of the grabbed card inside its pile (tableau piles); 0 for every other pile. */
  readonly index: number;
}

export interface ParsedPile {
  readonly kind: "t" | "f" | "c" | "stock" | "waste";
  readonly n: number;
}

export const parsePile = (id: string): ParsedPile => {
  if (id === "stock" || id === "waste") return { kind: id, n: 0 };
  const kind = id[0] as "t" | "f" | "c";
  return { kind, n: Number(id.slice(1)) };
};

const topOf = (cards: readonly number[]): number | undefined => cards[cards.length - 1];

/** The pile a move takes its cards from. */
export const moveSource = (m: Move): string => {
  switch (m.kind) {
    case "tt":
    case "tf":
    case "tc":
      return `t${m.from}`;
    case "wt":
    case "wf":
      return "waste";
    case "ct":
    case "cf":
      return `c${m.from}`;
    case "ft":
      return `f${m.from}`;
    default:
      return "stock";
  }
};

export const movingCard = (state: GameState, m: Move): number | undefined => {
  switch (m.kind) {
    case "tt":
      return (state.tableau[m.from] as readonly number[])[
        (state.tableau[m.from] as readonly number[]).length - m.count
      ];
    case "tf":
    case "tc":
      return topOf(state.tableau[m.from] as readonly number[]);
    case "wt":
    case "wf":
      return topOf(state.waste);
    case "ct":
    case "cf":
      return state.cells[m.from];
    default:
      return undefined;
  }
};

/** The pile a move puts its cards on. Foundation moves go to the pile of the card's suit. */
export const moveTarget = (state: GameState, m: Move): string | null => {
  switch (m.kind) {
    case "tt":
    case "wt":
    case "ft":
    case "ct":
      return `t${m.to}`;
    case "tc":
      return `c${m.to}`;
    case "tf":
    case "wf":
    case "cf": {
      const card = movingCard(state, m);
      return card === undefined ? null : `f${suitOf(card)}`;
    }
    default:
      return null;
  }
};

const isFoundationMove = (m: Move): boolean =>
  m.kind === "tf" || m.kind === "wf" || m.kind === "cf";

/** Number of cards that travel with a grab, or null when the grab is not allowed. */
export const grabCount = (state: GameState, src: Source): number | null => {
  const { kind, n } = parsePile(src.pile);
  if (kind === "t") {
    const pile = state.tableau[n];
    if (pile === undefined || src.index < (state.down[n] as number) || src.index >= pile.length) {
      return null;
    }
    const ok =
      state.options.variant === "spider"
        ? buildsSameSuit(pile, src.index)
        : buildsAlternating(pile, src.index);
    return ok ? pile.length - src.index : null;
  }
  if (kind === "waste") return src.index === state.waste.length - 1 && src.index >= 0 ? 1 : null;
  if (kind === "c") return (state.cells[n] ?? -1) >= 0 ? 1 : null;
  if (kind === "f") {
    const rank = state.foundation[n] ?? 0;
    return state.options.variant === "klondike" && rank > 0 && src.index === rank - 1 ? 1 : null;
  }
  return null;
};

export const heldCards = (state: GameState, src: Source): number[] => {
  const count = grabCount(state, src);
  if (count === null) return [];
  const { kind, n } = parsePile(src.pile);
  if (kind === "t") return (state.tableau[n] as readonly number[]).slice(src.index);
  if (kind === "waste") return state.waste.slice(-1);
  if (kind === "c") return [state.cells[n] as number];
  return [];
};

/** Legal moves that start from the grabbed cards. */
export const movesFrom = (state: GameState, src: Source): Move[] => {
  const count = grabCount(state, src);
  if (count === null) return [];
  return legalMoves(state).filter((m) => {
    if (moveSource(m) !== src.pile) return false;
    if (m.kind === "tt") return m.count === count;
    return count === 1;
  });
};

export const dropTargets = (state: GameState, moves: readonly Move[]): Set<string> => {
  const out = new Set<string>();
  for (const m of moves) {
    const target = moveTarget(state, m);
    if (target) out.add(target);
  }
  return out;
};

export const dropMove = (state: GameState, src: Source, target: string): Move | null =>
  movesFrom(state, src).find((m) => moveTarget(state, m) === target) ?? null;

export interface Pointer {
  readonly x: number;
  readonly y: number;
}

/** Picks the legal pile under the pointer, else the one the dragged card overlaps most. */
export const resolveDrop = (
  zones: Readonly<Record<string, Rect>>,
  pointer: Pointer,
  held: Rect,
  targets: ReadonlySet<string>,
): string | null => {
  for (const id of targets) {
    const zone = zones[id];
    if (zone && rectContains(zone, pointer.x, pointer.y)) return id;
  }
  let best: string | null = null;
  let bestArea = held.w * held.h * 0.2;
  for (const id of targets) {
    const zone = zones[id];
    if (!zone) continue;
    const area = overlapArea(held, zone);
    if (area > bestArea) {
      best = id;
      bestArea = area;
    }
  }
  return best;
};

export interface TapChoice {
  /** What a single tap does (draw, the best build, a cell...). */
  readonly primary: Move | null;
  /** The foundation move, when the grabbed card can go up. */
  readonly foundation: Move | null;
  /** True when a single tap has two sensible answers, so a double tap picks the foundation. */
  readonly ambiguous: boolean;
}

const scoreMove = (state: GameState, m: Move): number => {
  switch (m.kind) {
    case "draw":
    case "recycle":
      return 100;
    case "tf":
    case "wf":
    case "cf":
      return 90;
    case "tc":
      return 20;
    case "ft":
      return 5;
    default:
      break;
  }
  const dest = state.tableau[m.to] as readonly number[];
  if (dest.length === 0) {
    const whole =
      m.kind === "tt" &&
      (state.tableau[m.from] as readonly number[]).length === m.count &&
      state.down[m.from] === 0;
    return whole ? -50 : 40;
  }
  let score = 80;
  if (m.kind === "tt") {
    const source = state.tableau[m.from] as readonly number[];
    if (
      source.length === (state.down[m.from] as number) + m.count &&
      (state.down[m.from] as number) > 0
    ) {
      score += 10;
    }
    const head = source[source.length - m.count] as number;
    const top = topOf(dest) as number;
    if (state.options.variant === "spider" && suitOf(head) === suitOf(top)) score += 8;
  }
  return score;
};

export const tapChoice = (state: GameState, src: Source): TapChoice => {
  if (src.pile === "stock") {
    const m = legalMoves(state).find((move) => move.kind === "draw" || move.kind === "recycle");
    return { primary: m ?? null, foundation: null, ambiguous: false };
  }
  const moves = movesFrom(state, src);
  const foundation = moves.find(isFoundationMove) ?? null;
  const others = moves.filter((m) => !isFoundationMove(m) && m.kind !== "ft");
  let best: Move | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const m of others) {
    const score = scoreMove(state, m);
    if (score > bestScore) {
      best = m;
      bestScore = score;
    }
  }
  const useful = best !== null && bestScore > 0 ? best : null;
  if (foundation && useful) return { primary: useful, foundation, ambiguous: true };
  const fallback = foundation ?? useful ?? moves.find((m) => m.kind === "ft") ?? null;
  return { primary: fallback, foundation, ambiguous: false };
};

/** Index of the first grabbed card for a move (so hints can highlight the cards that travel). */
export const moveSourceIndex = (state: GameState, m: Move): number => {
  switch (m.kind) {
    case "tt":
      return (state.tableau[m.from] as readonly number[]).length - m.count;
    case "tf":
    case "tc":
      return (state.tableau[m.from] as readonly number[]).length - 1;
    case "wt":
    case "wf":
      return state.waste.length - 1;
    case "ft":
      return (state.foundation[m.from] ?? 1) - 1;
    default:
      return 0;
  }
};
