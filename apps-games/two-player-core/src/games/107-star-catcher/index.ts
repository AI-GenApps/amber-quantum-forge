import type { GameCore } from "../../match/types";
import { createStarBot } from "./bot";
import { applyInput, createState, isLegal, outcome, scoreOf, stepState, viewOf } from "./rules";
import type { StarAction, StarCatcherView, StarState } from "./types";

export { createStarBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 107. */
export const metadata = {
  id: 107,
  slug: "star-catcher",
  name: "Star Catcher",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Star Catcher: steer a comet to the one star on the field before the rival does; black holes cost
 * a star and a stun. One scoring match to 7 stars (an inner score), so `pointsToWin` is 1 and there
 * is one round.
 */
export const core: GameCore<StarState, StarAction, StarCatcherView> = {
  id: "107-star-catcher",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createStarBot(),
  init: createState,
  actor: (state) => (outcome(state) === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepState,
  outcome,
  score: scoreOf,
  view: viewOf,
};

export const starCatcherCore = core;
export const starCatcherMetadata = metadata;
export const meta = metadata;
