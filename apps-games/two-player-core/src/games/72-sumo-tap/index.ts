import type { GameCore } from "../../match/types";
import { createSumoBot } from "./bot";
import {
  applyTap,
  initSumo,
  isLegalTap,
  outcomeOf,
  type SumoAction,
  type SumoState,
  type SumoView,
  scoreOf,
  stepSumo,
  viewOf,
} from "./rules";

export { createSumoBot } from "./bot";
export type { SumoAction, SumoState, SumoView } from "./rules";

/** Catalog metadata for game 72. */
export const metadata = {
  id: 72,
  slug: "sumo-tap",
  name: "Sumo Tap",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time tap-mash shoving contest: every bout has a winner, first to 3 bouts wins. */
export const core: GameCore<SumoState, SumoAction, SumoView> = {
  id: "72-sumo-tap",
  kind: "realtime",
  match: {},
  bot: createSumoBot(),
  init: () => initSumo(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalTap,
  apply: (state, seat) => applyTap(state, seat),
  step: (state) => stepSumo(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const sumoTapCore = core;
export const sumoTapMetadata = metadata;
