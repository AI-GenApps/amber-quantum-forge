import type { GameCore } from "../../match/types";
import { createCheeseBot } from "./bot";
import { applyPress, initCheese, isLegalPress, outcomeOf, stepCheese, viewOf } from "./rules";
import type { CheeseAction, CheeseState, CheeseView } from "./types";

export { CHEESE_BOT_LEVELS, createCheeseBot } from "./bot";
export * from "./constants";
export { angleDiff, normaliseDegrees } from "./mice";
export { pawStrip } from "./paws";
export type {
  Cheese,
  CheeseAction,
  CheeseState,
  CheeseView,
  Mouse,
  MouseView,
  PawView,
} from "./types";

/** Catalog metadata for game 80. */
export const metadata = {
  id: 80,
  slug: "cheese-dash",
  name: "Cheese Dash",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** One-button dash for cheese in a shared yard, dodging paws: first to 5 cheese wins. */
export const core: GameCore<CheeseState, CheeseAction, CheeseView> = {
  id: "80-cheese-dash",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createCheeseBot(),
  init: initCheese,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalPress,
  apply: (state, seat, action) => applyPress(state, seat, action),
  step: (state) => stepCheese(state),
  outcome: outcomeOf,
  score: (state) => state.scores,
  view: viewOf,
};

export const cheeseDashCore = core;
export const cheeseDashMetadata = metadata;
