import type { GameCore } from "../../match/types";
import { createQuickBot } from "./bot";
import { applyLock, initQuick, isLegalLock, outcomeOf, scoreOf, stepQuick, viewOf } from "./rules";
import type { QuickAction, QuickState, QuickView } from "./types";

export { initialBoards, pointsOf, radiusOf } from "./boards";
export { AIMING, createQuickBot } from "./bot";
export * from "./constants";
export { sweepX, sweepY, targetAt } from "./rules";
export type { Board, QuickAction, QuickState, QuickView, Range, Shot } from "./types";

/** Catalog metadata for game 20. */
export const metadata = {
  id: 20,
  slug: "quick-shot",
  name: "Quick Shot",
  arch: "AS",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Two identical target ranges, one per seat. Two taps per shot: the first locks the sideways
 * line, the second locks the height and fires. Small boards score double; first to 10 wins.
 */
export const core: GameCore<QuickState, QuickAction, QuickView> = {
  id: "20-quick-shot",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createQuickBot(),
  init: ({ firstSeat, rng }) => initQuick(firstSeat, rng.int(0x7fffffff)),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalLock,
  apply: (state, seat) => applyLock(state, seat),
  step: (state) => stepQuick(state),
  legalActions: (state, seat) =>
    isLegalLock(state, seat, { type: "lock" }) ? [{ type: "lock" }] : [],
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const quickShotCore = core;
export const quickShotMetadata = metadata;
