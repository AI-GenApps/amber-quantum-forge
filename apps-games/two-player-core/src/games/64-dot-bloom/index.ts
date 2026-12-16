import type { Bot } from "../../bot/types";
import { createGridGame, type GridView } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { evaluateBloom } from "./evaluate";
import { type BloomAction, type BloomState, bloomSpec, tapCell } from "./rules";

export { evaluateBloom } from "./evaluate";
export type { BloomAction, BloomState } from "./rules";

export type BloomView = GridView<BloomState>;

/** Catalog metadata for game 64. */
export const metadata = {
  id: 64,
  slug: "dot-bloom",
  name: "Dot Bloom",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<BloomState, BloomAction>({
  ...bloomSpec,
  evaluate: evaluateBloom,
  minimax: {
    maxNodes: 60_000,
    levels: {
      1: { depth: 1, blunder: 0.4 },
      2: { depth: 2, blunder: 0.1 },
      3: { depth: 4, blunder: 0 },
    },
  },
});

const searchBot = grid.bot as Bot<BloomView, BloomAction>;

/**
 * Bot class M: the grid kit's minimax over the real burst rules, scored by `evaluateBloom`.
 * Easy looks one tap ahead and taps a random own cell 40% of the time, medium looks two taps
 * ahead (10% random), hard four taps ahead inside a node budget and, like a player would, takes
 * a tap that wins at once before searching deeper (the search alone sees every forced win in
 * reach as equal). It submits `{ cell }` like a tap.
 */
export const bloomBot: Bot<BloomView, BloomAction> = {
  pick(view, rng, level) {
    if (level === 3) {
      const wins = (grid.legalActions?.(view, view.you) ?? []).filter(
        (action) => tapCell(view, view.you, action).winner === view.you,
      );
      if (wins.length > 0) return rng.pick(wins);
    }
    return searchBot.pick(view, rng, level);
  },
};

export const core: GameCore<BloomState, BloomAction, BloomView> = { ...grid, bot: bloomBot };

export const dotBloomCore = core;
export const dotBloomMetadata = metadata;
