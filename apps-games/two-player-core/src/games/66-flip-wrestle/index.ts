import type { GameCore } from "../../match/types";
import { createFlipBot } from "./bot";
import { applyAction, initFlip, isLegalAction, outcomeOf, stepFlip, viewOf } from "./rules";
import type { FlipAction, FlipState, FlipView } from "./types";

export { createFlipBot, FLIP_BOT_LEVELS, type FlipBotLevel } from "./bot";
export * from "./constants";
export { isFree, matAt } from "./rules";
export type {
  DownReason,
  FlipAction,
  FlipState,
  FlipView,
  HopAction,
  Wind,
  WindLevel,
  Wrestler,
  WrestlerView,
} from "./types";

/** Catalog metadata for game 66. */
export const metadata = {
  id: 66,
  slug: "flip-wrestle",
  name: "Flip Wrestle",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * A hopping shoving duel on a short mat: tap to hop into the rival, tip it over past 80 degrees of
 * lean or off the mat, and mind the wind. First to 3 round wins, at most 5 rounds. A round where
 * both go down in the same step is drawn. There is no in-round score: the shell shows the round wins.
 */
export const core: GameCore<FlipState, FlipAction, FlipView> = {
  id: "66-flip-wrestle",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createFlipBot(),
  init: initFlip,
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalAction,
  apply: (state, seat, action) => applyAction(state, seat, action),
  step: (state) => stepFlip(state),
  outcome: outcomeOf,
  view: viewOf,
};

export const flipWrestleCore = core;
export const flipWrestleMetadata = metadata;
