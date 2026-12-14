import type { GameCore } from "../../match/types";
import { createPairFlipBot, FLIP_THINK_TICKS } from "./bot";
import { applyFlip, createState, flippable, isLegal, outcome, view } from "./rules";
import type { FlipAction, PairFlipState, PairFlipView } from "./types";

export { createPairFlipBot, MEMORY_LEVELS } from "./bot";
export * from "./types";

/** Memory pairs on a 4 by 5 table. First to 2 round wins, at most 3 rounds; 5 pairs each is a drawn round. */
export const pairFlipCore: GameCore<PairFlipState, FlipAction, PairFlipView> = {
  id: "35-pair-flip",
  kind: "turn",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createPairFlipBot(),
  botThinkTicks: FLIP_THINK_TICKS,
  init: createState,
  actor: (state) => (outcome(state) ? null : state.turn),
  isLegal,
  apply: (state, seat, action) => applyFlip(state, seat, action),
  legalActions: (state, seat) =>
    seat === state.turn && !outcome(state) ? flippable(state).map((flip) => ({ flip })) : [],
  outcome,
  score: (state) => state.pairs,
  view,
};

export const pairFlipMeta = {
  id: 35,
  slug: "pair-flip",
  name: "Pair Flip",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

export const core = pairFlipCore;
export const meta = pairFlipMeta;
