import type { GameCore } from "../../match/types";
import { createFishBot } from "./bot";
import { applySteer, initFish, isLegalSteer, outcomeOf, scoreOf, stepFish, viewOf } from "./rules";
import type { FishState, FishView, SteerAction } from "./types";

export { createFishBot } from "./bot";
export * from "./constants";
export { freeSpans, usableSpan } from "./rows";
export { wallSpeedAt } from "./rules";
export * from "./types";

/** Catalog metadata for game 54. */
export const metadata = {
  id: 54,
  slug: "fish-dash",
  name: "Fish Dash",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Each seat's fish swims up its own lane ahead of a closing wall of chasers; last one caught wins. */
export const core: GameCore<FishState, SteerAction, FishView> = {
  id: "54-fish-dash",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createFishBot(),
  init: ({ rng }) => initFish(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalSteer,
  apply: (state, seat, action) => applySteer(state, seat, action),
  step: (state) => stepFish(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const fishDashCore = core;
export const fishDashMetadata = metadata;
