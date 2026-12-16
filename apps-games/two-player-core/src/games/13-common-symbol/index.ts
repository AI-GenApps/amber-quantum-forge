import type { GameCore } from "../../match/types";
import { createSymbolBot } from "./bot";
import { applyTap, initSymbols, isLegalTap, outcomeOf, stepSymbols, viewOf } from "./rules";
import type { SymbolState, SymbolView, TapAction } from "./types";

export { createSymbolBot, FINDER_LEVELS } from "./bot";
export {
  CARD_SYMBOLS,
  commonSymbols,
  layoutCard,
  makeDeal,
  POOL_SIZE,
  SCALE_RADIUS,
  SYMBOL_NAMES,
} from "./deal";
export { DEAL_TICKS, LOCKOUT_TICKS, POINTS_TO_WIN, RESULT_TICKS } from "./rules";
export type {
  Card,
  Deal,
  Placed,
  SymbolState,
  SymbolView,
  TapAction,
} from "./types";

/** Catalog metadata for game 13. */
export const metadata = {
  id: 13,
  slug: "common-symbol",
  name: "Common Symbol",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Symbol-spotting race: each seat has a card of eight symbols, the two cards share exactly one,
 * and the first seat to tap it scores. First to 10 points wins; one round per match.
 */
export const core: GameCore<SymbolState, TapAction, SymbolView> = {
  id: "13-common-symbol",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createSymbolBot(),
  init: ({ rng }) => initSymbols(rng),
  actor: (state) => (outcomeOf(state) === null ? "both" : null),
  isLegal: isLegalTap,
  apply: (state, seat, action) => applyTap(state, seat, action),
  step: (state, { rng }) => stepSymbols(state, rng),
  outcome: outcomeOf,
  score: (state) => state.scores,
  view: viewOf,
};

export const commonSymbolCore = core;
export const commonSymbolMetadata = metadata;
export const meta = metadata;
