import { createMinimaxBot, type MinimaxLevel, type SearchModel } from "../../bot/minimax";
import type { Bot, LevelTable } from "../../bot/types";
import { createGridSearchModel, GRID_WIN_SCORE, type GridView } from "../../kits/grid";
import { evaluateMancala } from "./evaluate";
import {
  capturesWith,
  endsInStore,
  type MancalaAction,
  type MancalaState,
  mancalaSpec,
  openPits,
} from "./rules";

export type MancalaView = GridView<MancalaState>;

/** Depth and blunder per level; level 1 is the scripted easy bot below and only uses its blunder. */
export const MANCALA_LEVELS: LevelTable<MinimaxLevel> = {
  1: { depth: 1, blunder: 0.3 },
  2: { depth: 4, blunder: 0.1 },
  3: { depth: 10, blunder: 0 },
};

/** Positions searched per decision (the branching factor is at most six). */
export const MANCALA_MAX_NODES = 150_000;

/** Moves that end in the store or capture come first, which prunes far more. */
const ordered = (view: MancalaView): readonly MancalaAction[] => {
  const seat = view.turn;
  const score = (pit: number): number =>
    (endsInStore(view, seat, pit) ? 2 : 0) + (capturesWith(view, seat, pit) ? 1 : 0);
  return openPits(view, seat)
    .map((pit) => ({ pit, rank: score(pit) }))
    .sort((a, b) => b.rank - a.rank || a.pit - b.pit)
    .map(({ pit }) => ({ pit }));
};

const base = createGridSearchModel(mancalaSpec);

/** The search model: the rules of the spec, evaluation by stones, and ordered moves. */
export const mancalaModel: SearchModel<MancalaView, MancalaAction> = {
  ...base,
  actions: ordered,
  evaluate: (view, seat) => Math.min(GRID_WIN_SCORE - 1, evaluateMancala(view, seat)),
};

const searcher = createMinimaxBot(mancalaModel, {
  levels: MANCALA_LEVELS,
  maxNodes: MANCALA_MAX_NODES,
});

/**
 * Bot class H. Easy looks one move ahead by script: an extra turn first, then a capture, otherwise a
 * random pit, and plays a random pit three times in ten. Medium and hard run the alpha-beta search
 * (depth 4 with one random move in ten, depth 10 with none); ties are broken with the bot's own rng.
 * It reads only its view and submits `{ pit }` like a tap.
 */
export const mancalaBot: Bot<MancalaView, MancalaAction> = {
  pick(view, rng, level) {
    const open = openPits(view, view.you);
    if (open.length === 0) throw new Error("mancala bot: no pit to play");
    if (level !== 1) return searcher.pick(view, rng, level);
    if (rng.chance(MANCALA_LEVELS[1].blunder)) return { pit: rng.pick(open) };
    const again = open.filter((pit) => endsInStore(view, view.you, pit));
    if (again.length > 0) return { pit: rng.pick(again) };
    const takes = open.filter((pit) => capturesWith(view, view.you, pit));
    return { pit: rng.pick(takes.length > 0 ? takes : open) };
  },
};
