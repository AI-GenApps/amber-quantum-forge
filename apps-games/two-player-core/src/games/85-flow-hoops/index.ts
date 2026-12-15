import type { GameCore } from "../../match/types";
import { createFlowBot } from "./bot";
import { applyPush, initFlow, isLegalPush, outcomeOf, scoreOf, stepFlow, viewOf } from "./rules";
import type { FlowState, FlowView, PushAction } from "./types";

export { createFlowBot } from "./bot";
export * from "./constants";
export { currentAt } from "./current";
export { flyBall } from "./flight";
export * from "./types";

/** Catalog metadata for game 85. */
export const metadata = {
  id: 85,
  slug: "flow-hoops",
  name: "Flow Hoops",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Two tanks, one per seat, run side by side on the same seeded stream: tap the left and right
 * buttons to push water and steer the ball up through the hoop. First to 15 balls wins.
 */
export const core: GameCore<FlowState, PushAction, FlowView> = {
  id: "85-flow-hoops",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createFlowBot(),
  init: ({ rng }) => initFlow(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalPush,
  apply: (state, seat, action) => applyPush(state, seat, action),
  step: stepFlow,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const flowHoopsCore = core;
export const flowHoopsMetadata = metadata;
