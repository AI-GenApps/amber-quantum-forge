import type { GameCore } from "../../match/types";
import { createReelBot } from "./bot";
import {
  applyTap,
  initReel,
  isLegalTap,
  legalTaps,
  outcomeOf,
  scoreOf,
  stepReel,
  viewOf,
} from "./rules";
import type { ReelState, ReelView, TapAction } from "./types";

export { createReelBot } from "./bot";
export { aimAngle } from "./pond";
export * from "./types";

/** Catalog metadata for game 77. */
export const metadata = {
  id: 77,
  slug: "reel-race",
  name: "Reel Race",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time fishing race on two identical ponds: cast, reel in and reach 25 points first. */
export const core: GameCore<ReelState, TapAction, ReelView> = {
  id: "77-reel-race",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createReelBot(),
  init: ({ rng }) => initReel(rng),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalTap,
  apply: (state, seat, action) => applyTap(state, seat, action),
  step: (state) => stepReel(state),
  legalActions: legalTaps,
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const reelRaceCore = core;
export const reelRaceMetadata = metadata;
