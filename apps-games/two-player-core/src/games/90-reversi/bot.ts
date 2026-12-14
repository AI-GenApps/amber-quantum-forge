import { alphaBeta, type Bot, type LevelTable, type SearchModel } from "../../bot";
import type { GridView } from "../../kits/grid";
import type { Seat } from "../../match/seats";
import { emptiesOf, evaluateReversi, ORDER, TERMINAL } from "./evaluate";
import { flipsFor, place, type ReversiAction, type ReversiState } from "./rules";

export type ReversiView = GridView<ReversiState>;

export interface ReversiLevel {
  /** Search depth in plies; 0 means greedy (most flips, corners first). */
  readonly depth: number;
  /** Positions searched per decision. */
  readonly maxNodes: number;
  /** Probability of playing a random legal square instead of the best one. */
  readonly blunder: number;
}

export const REVERSI_LEVELS: LevelTable<ReversiLevel> = {
  1: { depth: 0, maxNodes: 0, blunder: 0.25 },
  2: { depth: 3, maxNodes: 6_000, blunder: 0.08 },
  3: { depth: 6, maxNodes: 12_000, blunder: 0 },
};

/** At this many empty squares or fewer the hard bot searches to the end of the game. */
export const SOLVE_EMPTIES = 8;
export const SOLVE_NODES = 400_000;

const actionsOf = (view: ReversiView): ReversiAction[] =>
  [...view.legal].sort((a, b) => (ORDER[b] ?? 0) - (ORDER[a] ?? 0)).map((cell) => ({ cell }));

/** A settled game is worth more the bigger the margin, so the exact solve maximises discs. */
const terminalValue = (view: ReversiView, seat: Seat): number | null => {
  if (view.winner === null) return null;
  if (view.winner === "draw") return 0;
  const other = seat === "p1" ? "p2" : "p1";
  const margin = view.counts[seat] - view.counts[other];
  return (view.winner === seat ? TERMINAL : -TERMINAL) + margin;
};

export const reversiSearchModel: SearchModel<ReversiView, ReversiAction> = {
  seatOf: (view) => view.you,
  turnOf: (view) => view.turn,
  actions: actionsOf,
  play: (view, action) => ({ ...place(view, view.turn, action), you: view.you }),
  terminal: terminalValue,
  evaluate: evaluateReversi,
};

const CORNER_BONUS = 1000;

const greedyScore = (view: ReversiView, action: ReversiAction): number => {
  const flips = flipsFor(view.board.cells, action.cell, view.turn).length;
  return flips + (ORDER[action.cell] === 100 ? CORNER_BONUS : 0);
};

const bestOf = <T>(items: readonly T[], score: (item: T) => number): T[] => {
  let best = Number.NEGATIVE_INFINITY;
  let picked: T[] = [];
  for (const item of items) {
    const value = score(item);
    if (value > best) {
      best = value;
      picked = [item];
    } else if (value === best) {
      picked.push(item);
    }
  }
  return picked;
};

const searchPick = (
  view: ReversiView,
  actions: readonly ReversiAction[],
  depth: number,
  maxNodes: number,
): ReversiAction[] => {
  const share = Math.max(1, Math.floor(maxNodes / actions.length));
  return bestOf(actions, (action) =>
    alphaBeta(reversiSearchModel, reversiSearchModel.play(view, action), depth - 1, view.you, {
      nodes: share,
    }),
  );
};

/**
 * Bot class H. Easy plays greedy (most flips, corners first) and a random square one time in
 * four. Medium searches three plies with the full evaluation. Hard searches six plies inside a
 * node budget and solves the game exactly once eight or fewer squares are empty; it never plays
 * at random. Equal best squares are broken with the bot's own seeded rng.
 */
export const reversiBot: Bot<ReversiView, ReversiAction> = {
  pick(view, rng, level) {
    if (view.winner !== null || view.legal.length === 0) {
      throw new Error("reversi bot: no legal square to play");
    }
    const actions = actionsOf(view);
    const setting = REVERSI_LEVELS[level];
    const only = actions.length === 1;
    if (only || rng.chance(setting.blunder)) return rng.pick(actions);
    if (level === 1) return rng.pick(bestOf(actions, (action) => greedyScore(view, action)));
    const solve = level === 3 && emptiesOf(view) <= SOLVE_EMPTIES;
    const depth = solve ? emptiesOf(view) : setting.depth;
    const budget = solve ? SOLVE_NODES : setting.maxNodes;
    return rng.pick(searchPick(view, actions, depth, budget));
  },
};
