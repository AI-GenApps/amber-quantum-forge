import type { GameCore } from "../../match/types";
import { trucoBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, view } from "./rules";
import type { TrucoAction, TrucoState, TrucoView } from "./types";

export { envidoCalls, envidoStake } from "./calls";
export { nextStake, type RuleSet, type Rules, rulesOf, SETS } from "./sets";
export { argentine, brazilian, envidoOf, manilha } from "./strength";
export { leader } from "./tricks";
export * from "./types";

/** Catalog metadata for game 127. */
export const meta = {
  id: 127,
  slug: "truco",
  name: "Truco",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Win two of three tricks, raise the stake and bluff. Several hands to the target live inside one
 * core round, so one phone, the bot and an online table all play the same match.
 */
export const core: GameCore<TrucoState, TrucoAction, TrucoView> = {
  id: "127-truco",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  passDevice: true,
  bot: trucoBot,
  botThinkTicks: { 1: 60, 2: 48, 3: 36 },
  init: initialState,
  actor: (state) => state.turn,
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score: (state) => state.scores,
  view,
};
