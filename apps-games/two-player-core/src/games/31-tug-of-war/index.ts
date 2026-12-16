import type { GameCore } from "../../match/types";
import { createTugBot } from "./bot";
import {
  applyTap,
  initTug,
  isLegalTap,
  outcomeOf,
  scoreOf,
  stepTug,
  type TugAction,
  type TugState,
  type TugView,
  viewOf,
} from "./rules";

export { createTugBot } from "./bot";
export type { TugAction, TugState, TugView } from "./rules";

/** Catalog metadata for game 31. */
export const metadata = {
  id: 31,
  slug: "tug-of-war",
  name: "Tug of War",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time tap-mash rope pull: a net lead of 12 taps wins the pull, first to 3 pulls wins. */
export const core: GameCore<TugState, TugAction, TugView> = {
  id: "31-tug-of-war",
  kind: "realtime",
  match: {},
  bot: createTugBot(),
  init: () => initTug(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalTap,
  apply: (state, seat) => applyTap(state, seat),
  step: (state) => stepTug(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const tugOfWarCore = core;
export const tugOfWarMetadata = metadata;
