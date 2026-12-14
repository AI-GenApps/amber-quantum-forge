import type { GameCore } from "../../match/types";
import { createStampedeBot } from "./bot";
import { applyJump, initStampede, isLegalJump, outcomeOf, stepStampede, viewOf } from "./rules";
import type { StampedeAction, StampedeState, StampedeView } from "./types";

export { createStampedeBot, STAMPEDE_BOT_LEVELS } from "./bot";
export * from "./constants";
export { SAFE_CENTRE, SAFE_WINDOW } from "./jump";
export type {
  Hazard,
  HazardView,
  RunnerView,
  StampedeAction,
  StampedeState,
  StampedeView,
} from "./types";

/** Catalog metadata for game 93. */
export const metadata = {
  id: 93,
  slug: "stampede",
  name: "Stampede",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Jump the hazards rolling in from either side; the last runner standing wins the round. */
export const core: GameCore<StampedeState, StampedeAction, StampedeView> = {
  id: "93-stampede",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createStampedeBot(),
  init: initStampede,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalJump,
  apply: (state, seat, action) => applyJump(state, seat, action),
  step: (state) => stepStampede(state),
  outcome: outcomeOf,
  score: (state) => ({ p1: state.runners.p1.cleared, p2: state.runners.p2.cleared }),
  view: viewOf,
};

export const stampedeCore = core;
export const stampedeMetadata = metadata;
