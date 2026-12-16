import type { GameCore } from "../../match/types";
import { createBeachBot } from "./bot";
import { applyInput, initBall, isLegalInput, outcomeOf, stepBall, viewOf } from "./rules";
import type { BallAction, BallState, BallView } from "./types";

export { createBeachBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 111. */
export const metadata = {
  id: 111,
  slug: "beach-ball",
  name: "Beach Ball",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Bump the beach ball past the rival's end line; every goal is a round, first to 3 wins. */
export const core: GameCore<BallState, BallAction, BallView> = {
  id: "111-beach-ball",
  kind: "realtime",
  match: { pointsToWin: 3, maxRounds: 5 },
  bot: createBeachBot(),
  init: initBall,
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: stepBall,
  outcome: outcomeOf,
  view: viewOf,
};

export const beachBallCore = core;
export const beachBallMetadata = metadata;
