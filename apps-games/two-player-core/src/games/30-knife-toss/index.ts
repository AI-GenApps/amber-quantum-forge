import type { GameCore } from "../../match/types";
import { createKnifeBot } from "./bot";
import {
  applyThrow,
  initKnife,
  isLegalThrow,
  outcomeOf,
  scoreOf,
  stepKnife,
  viewOf,
} from "./rules";
import type { KnifeAction, KnifeState, KnifeView } from "./types";

export { createKnifeBot, THROWING } from "./bot";
export * from "./constants";
export { angularDistance, normalise, obstaclesFor } from "./plan";
export { clashes, landingAngle, omegaOf } from "./rules";
export type { Blade, Flying, KnifeAction, KnifeState, KnifeView } from "./types";

/** Catalog metadata for game 30. */
export const metadata = {
  id: 30,
  slug: "knife-toss",
  name: "Knife Toss",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Both seats throw blades into one spinning log; a blade that lands clear scores, one that hits
 * another blade is lost and costs a point. First to 20 points wins the single round.
 */
export const core: GameCore<KnifeState, KnifeAction, KnifeView> = {
  id: "30-knife-toss",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createKnifeBot(),
  init: ({ firstSeat, rng }) => initKnife(firstSeat, rng.int(0x7fffffff)),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal: isLegalThrow,
  apply: (state, seat) => applyThrow(state, seat),
  step: (state) => stepKnife(state),
  legalActions: (state, seat) =>
    isLegalThrow(state, seat, { type: "throw" }) ? [{ type: "throw" }] : [],
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const knifeTossCore = core;
export const knifeTossMetadata = metadata;
