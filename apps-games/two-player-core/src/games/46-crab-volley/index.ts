import type { GameCore } from "../../match/types";
import { createVolleyBot } from "./bot";
import { applyAction, initVolley, isLegalAction, outcomeOf, stepVolley, viewOf } from "./rules";
import type { VolleyAction, VolleyState, VolleyView } from "./types";

export { createVolleyBot, HOME, RUN_FROM_Y, VOLLEY_BOT_LEVELS, type VolleyBotLevel } from "./bot";
export * from "./constants";
export { forecast, launch, stepBall } from "./flight";
export { canHit, clampTarget } from "./rules";
export type {
  Ball,
  Crab,
  CrabView,
  PointInfo,
  PointReason,
  VolleyAction,
  VolleyPhase,
  VolleyState,
  VolleyView,
} from "./types";

/** Catalog metadata for game 46. */
export const metadata = {
  id: 46,
  slug: "crab-volley",
  name: "Crab Volley",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Beach volley with crabs: drop the ball in the rival's half; first to 5 points. */
export const core: GameCore<VolleyState, VolleyAction, VolleyView> = {
  id: "46-crab-volley",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createVolleyBot(),
  init: initVolley,
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalAction,
  apply: (state, seat, action) => applyAction(state, seat, action),
  step: (state) => stepVolley(state),
  outcome: outcomeOf,
  score: (state) => state.points,
  view: viewOf,
};

export const volleyCore = core;
export const volleyMetadata = metadata;
