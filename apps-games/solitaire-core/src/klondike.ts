import {
  alternatingRunLength,
  buildsAlternating,
  KING,
  makeCard,
  rankOf,
  stacksOnAlternating,
  suitOf,
} from "./cards";
import { drawMove, move, recycleMove, replaceAt } from "./moves";
import type { GameState, KlondikeOptions, Move } from "./types";

const FLIP_POINTS = 5;
const TO_TABLEAU_POINTS = 5;
const TO_FOUNDATION_POINTS = 10;
const FROM_FOUNDATION_POINTS = -15;
const DRAW1_RECYCLE_POINTS = -100;
const DRAW3_RECYCLE_POINTS = -20;
const DRAW3_FREE_RECYCLES = 3;

const options = (state: GameState): KlondikeOptions => state.options as KlondikeOptions;

const bump = (score: number, delta: number): number => Math.max(0, score + delta);

export const recycleCost = (opts: KlondikeOptions, recyclesAfter: number): number => {
  if (opts.draw === 1) return DRAW1_RECYCLE_POINTS;
  return recyclesAfter >= DRAW3_FREE_RECYCLES ? DRAW3_RECYCLE_POINTS : 0;
};

export const canRecycle = (state: GameState): boolean => {
  const { redeals } = options(state);
  return (
    state.stock.length === 0 &&
    state.waste.length > 0 &&
    (redeals === null || state.passes < redeals)
  );
};

const topOf = (pile: readonly number[]): number | undefined => pile[pile.length - 1];

const acceptsHead = (dest: readonly number[], head: number): boolean => {
  const top = topOf(dest);
  return top === undefined ? rankOf(head) === KING : stacksOnAlternating(head, top);
};

const removeTop = (
  state: GameState,
  pile: number,
  count: number,
): { readonly tableau: number[][]; readonly down: number[]; readonly flipped: boolean } => {
  const cards = state.tableau[pile] as readonly number[];
  const rest = cards.slice(0, cards.length - count);
  const down = state.down[pile] as number;
  const flipped = rest.length > 0 && down === rest.length;
  return {
    tableau: replaceAt(state.tableau, pile, rest) as number[][],
    down: replaceAt(state.down, pile, flipped ? down - 1 : down),
    flipped,
  };
};

const finish = (state: GameState, patch: Partial<GameState>, delta: number): GameState => ({
  ...state,
  ...patch,
  moves: state.moves + 1,
  score: bump(state.score, delta),
});

const drawFromStock = (state: GameState): GameState | null => {
  if (state.stock.length === 0) return null;
  const count = Math.min(options(state).draw, state.stock.length);
  const taken = state.stock.slice(state.stock.length - count).reverse();
  return finish(
    state,
    { stock: state.stock.slice(0, state.stock.length - count), waste: [...state.waste, ...taken] },
    0,
  );
};

const recycleWaste = (state: GameState): GameState | null => {
  if (!canRecycle(state)) return null;
  const passes = state.passes + 1;
  return finish(
    state,
    { stock: state.waste.slice().reverse(), waste: [], passes },
    recycleCost(options(state), passes),
  );
};

const foundationTarget = (state: GameState, card: number): boolean =>
  state.foundation[suitOf(card)] === rankOf(card) - 1;

const raise = (foundation: readonly number[], suit: number, by: number): number[] =>
  replaceAt(foundation, suit, (foundation[suit] as number) + by);

const wasteToFoundation = (state: GameState): GameState | null => {
  const card = topOf(state.waste);
  if (card === undefined || !foundationTarget(state, card)) return null;
  return finish(
    state,
    { waste: state.waste.slice(0, -1), foundation: raise(state.foundation, suitOf(card), 1) },
    TO_FOUNDATION_POINTS,
  );
};

const wasteToTableau = (state: GameState, to: number): GameState | null => {
  const card = topOf(state.waste);
  const dest = state.tableau[to];
  if (card === undefined || dest === undefined || !acceptsHead(dest, card)) return null;
  return finish(
    state,
    { waste: state.waste.slice(0, -1), tableau: replaceAt(state.tableau, to, [...dest, card]) },
    TO_TABLEAU_POINTS,
  );
};

const tableauToFoundation = (state: GameState, from: number): GameState | null => {
  const pile = state.tableau[from];
  const card = pile === undefined ? undefined : topOf(pile);
  if (card === undefined || !foundationTarget(state, card)) return null;
  const removed = removeTop(state, from, 1);
  return finish(
    state,
    {
      tableau: removed.tableau,
      down: removed.down,
      foundation: raise(state.foundation, suitOf(card), 1),
    },
    TO_FOUNDATION_POINTS + (removed.flipped ? FLIP_POINTS : 0),
  );
};

const foundationToTableau = (state: GameState, suit: number, to: number): GameState | null => {
  const rank = state.foundation[suit];
  const dest = state.tableau[to];
  if (rank === undefined || rank < 1 || dest === undefined) return null;
  const card = makeCard(suit, rank);
  if (!acceptsHead(dest, card)) return null;
  return finish(
    state,
    {
      foundation: raise(state.foundation, suit, -1),
      tableau: replaceAt(state.tableau, to, [...dest, card]),
    },
    FROM_FOUNDATION_POINTS,
  );
};

const tableauToTableau = (
  state: GameState,
  from: number,
  to: number,
  count: number,
): GameState | null => {
  const source = state.tableau[from];
  const dest = state.tableau[to];
  if (source === undefined || dest === undefined || from === to) return null;
  if (!Number.isInteger(count) || count < 1) return null;
  const faceUp = source.length - (state.down[from] as number);
  if (count > faceUp) return null;
  const head = source[source.length - count] as number;
  if (!buildsAlternating(source, source.length - count) || !acceptsHead(dest, head)) return null;
  const removed = removeTop(state, from, count);
  return finish(
    state,
    {
      tableau: replaceAt(removed.tableau, to, [...dest, ...source.slice(source.length - count)]),
      down: removed.down,
    },
    removed.flipped ? FLIP_POINTS : 0,
  );
};

export const klondikeApply = (state: GameState, m: Move): GameState | null => {
  switch (m.kind) {
    case "draw":
      return drawFromStock(state);
    case "recycle":
      return recycleWaste(state);
    case "wf":
      return wasteToFoundation(state);
    case "wt":
      return wasteToTableau(state, m.to);
    case "tf":
      return tableauToFoundation(state, m.from);
    case "ft":
      return foundationToTableau(state, m.from, m.to);
    case "tt":
      return tableauToTableau(state, m.from, m.to, m.count);
    default:
      return null;
  }
};

export const klondikeMoves = (state: GameState, prune: boolean): Move[] => {
  const out: Move[] = [];
  const tableau = state.tableau;
  const firstEmpty = tableau.findIndex((pile) => pile.length === 0);
  const wasteTop = topOf(state.waste);
  if (wasteTop !== undefined && foundationTarget(state, wasteTop)) out.push(move("wf"));
  for (let i = 0; i < tableau.length; i++) {
    const top = topOf(tableau[i] as readonly number[]);
    if (top !== undefined && foundationTarget(state, top)) out.push(move("tf", i));
  }
  if (wasteTop !== undefined) {
    for (let j = 0; j < tableau.length; j++) {
      if (prune && tableau[j]?.length === 0 && j !== firstEmpty) continue;
      if (acceptsHead(tableau[j] as readonly number[], wasteTop)) out.push(move("wt", 0, j));
    }
  }
  for (let i = 0; i < tableau.length; i++) {
    const source = tableau[i] as readonly number[];
    const run = alternatingRunLength(source, state.down[i] as number);
    for (let count = 1; count <= run; count++) {
      const head = source[source.length - count] as number;
      for (let j = 0; j < tableau.length; j++) {
        const dest = tableau[j] as readonly number[];
        if (j === i || !acceptsHead(dest, head)) continue;
        if (dest.length === 0) {
          if (prune && (j !== firstEmpty || count === source.length)) continue;
        }
        out.push(move("tt", i, j, count));
      }
    }
  }
  for (let suit = 0; suit < 4; suit++) {
    if ((state.foundation[suit] as number) < 1) continue;
    const card = makeCard(suit, state.foundation[suit] as number);
    for (let j = 0; j < tableau.length; j++) {
      if (prune && tableau[j]?.length === 0) continue;
      if (acceptsHead(tableau[j] as readonly number[], card)) out.push(move("ft", suit, j));
    }
  }
  if (state.stock.length > 0) out.push(drawMove());
  else if (canRecycle(state)) out.push(recycleMove());
  return out;
};

export const klondikeWon = (state: GameState): boolean =>
  state.foundation.every((rank) => rank === KING);
