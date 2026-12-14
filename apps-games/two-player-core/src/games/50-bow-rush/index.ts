import type { GameCore } from "../../match/types";
import { bowBot } from "./bot";
import { applyBow, initBow, isLegalBow, outcomeBow, scoreBow, stepBow, viewBow } from "./rules";
import type { BowAction, BowState, BowView } from "./types";

export * from "./bot";
export * from "./constants";
export { arrowHits, isLoaded } from "./lane";
export * from "./rules";
export { predictX } from "./schedule";
export * from "./types";

/** Catalog metadata for game 50. */
export const metadata = {
  id: 50,
  slug: "bow-rush",
  name: "Bow Rush",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time draw-and-release race: the first seat to 70 targets wins the one round. */
export const bowRushCore: GameCore<BowState, BowAction, BowView> = {
  id: "50-bow-rush",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: bowBot,
  init: initBow,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalBow,
  apply: (state, seat, action) => applyBow(state, seat, action),
  step: (state) => stepBow(state),
  outcome: outcomeBow,
  score: scoreBow,
  view: viewBow,
};

export const core = bowRushCore;
export const meta = metadata;
export const bowRushMetadata = metadata;
